
import { ProcessStep } from '../types';

const MAX_INLINE_FALLBACK_BYTES = 14 * 1024 * 1024;

const extractFrames = async (file: File): Promise<{ data: string; mimeType: string; timestamp: number }[]> => {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;

    const url = URL.createObjectURL(file);
    video.src = url;

    const cleanup = () => {
      clearTimeout(timeoutId);
      URL.revokeObjectURL(url);
    };

    // Overall safety timeout
    const timeoutId = setTimeout(() => {
      cleanup();
      reject(new Error("Timeout loading video frames."));
    }, 60000);

    video.onloadedmetadata = async () => {
      try {
        const duration = video.duration;
        if (!duration || !isFinite(duration) || duration <= 0) {
          cleanup();
          reject(new Error("Invalid video duration"));
          return;
        }

        // Target up to 30 frames to get a high-fidelity process sequence while keeping payload compact
        const maxFrames = 30;
        const interval = Math.max(0.5, duration / maxFrames);

        // Start slightly past 0 so seeking always fires even when currentTime starts at 0
        const firstTimestamp = Math.min(0.05, duration * 0.05);
        const timestamps: number[] = [firstTimestamp];
        for (let t = interval; t < duration; t += interval) {
          timestamps.push(t);
        }
        // Always capture near the end of the video
        if (duration > 0.3 && timestamps[timestamps.length - 1] < duration - 0.2) {
          timestamps.push(Math.max(firstTimestamp, duration - 0.1));
        }

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          cleanup();
          reject(new Error("Could not create canvas context"));
          return;
        }

        // Preserve aspect ratio with max width 640px
        const naturalWidth = video.videoWidth || 640;
        const naturalHeight = video.videoHeight || 360;
        const width = Math.min(640, naturalWidth);
        const height = Math.max(180, Math.round((width * naturalHeight) / naturalWidth));
        canvas.width = width;
        canvas.height = height;

        const frames: { data: string; mimeType: string; timestamp: number }[] = [];

        for (const t of timestamps) {
          await new Promise<void>((resolveSeek) => {
            let settled = false;
            const finishSeek = () => {
              if (settled) return;
              settled = true;
              clearTimeout(seekTimer);
              video.removeEventListener('seeked', onSeeked);
              resolveSeek();
            };

            const onSeeked = () => {
              try {
                ctx.drawImage(video, 0, 0, width, height);
                const base64Data = canvas.toDataURL('image/jpeg', 0.65).split(',')[1];
                if (base64Data) {
                  frames.push({
                    data: base64Data,
                    mimeType: 'image/jpeg',
                    timestamp: t
                  });
                }
              } catch (e) {
                console.error("Failed to capture frame at", t, e);
              }
              finishSeek();
            };

            // Per-frame timeout prevents a single stalled seek from blocking the whole extraction
            const seekTimer = setTimeout(() => {
              console.warn("Seek timed out at", t);
              finishSeek();
            }, 4000);

            video.addEventListener('seeked', onSeeked);
            video.currentTime = t;
          });
        }

        cleanup();
        if (frames.length === 0) {
          reject(new Error("Could not extract any frames from the video."));
          return;
        }
        resolve(frames);
      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    video.onerror = () => {
      cleanup();
      reject(new Error("Failed to load video file in browser."));
    };
  });
};

export const analyzeVideo = async (videoFile: File): Promise<ProcessStep[]> => {
  try {
    let payload: { frames?: { data: string; mimeType: string; timestamp: number }[]; inlineData?: { data: string; mimeType: string } };

    try {
      const frames = await extractFrames(videoFile);
      payload = { frames };
    } catch (frameError) {
      console.warn("Client-side frame extraction failed, checking fallback:", frameError);
      if (videoFile.size > MAX_INLINE_FALLBACK_BYTES) {
        throw new Error(
          "Could not decode this video format in the browser for frame sampling, and the file exceeds 14MB for direct upload. Please convert it to standard MP4 (H.264) or WebM and try again."
        );
      }

      const inlineData = await new Promise<{ data: string; mimeType: string }>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const res = reader.result as string;
          resolve({
            data: res.split(',')[1],
            mimeType: videoFile.type || 'video/mp4'
          });
        };
        reader.onerror = () => reject(new Error("Failed to read fallback video file"));
        reader.readAsDataURL(videoFile);
      });
      payload = { inlineData };
    }

    const response = await fetch('/api/analyze-video', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMsg = errorData.error || `Server returned status ${response.status}`;
      throw new Error(errorMsg);
    }

    const result = await response.json();
    return result as ProcessStep[];

  } catch (error) {
    console.error("Error calling backend analyze-video endpoint:", error);
    const errorMessage = error instanceof Error ? error.message : "The AI model failed to process the video. Please try again later.";
    throw new Error(errorMessage);
  }
};

