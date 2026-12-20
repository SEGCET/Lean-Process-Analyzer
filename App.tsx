import React, { useState, useRef, useEffect } from 'react';
import { Header } from './components/Header';
import { VideoUpload } from './components/VideoUpload';
import { AnalysisResultsTable } from './components/AnalysisResultsTable';
import { VideoPlayer } from './components/VideoPlayer';
import { Loader } from './components/Loader';
import { analyzeVideo } from './services/geminiService';
import { ProcessStep } from './types';
import { parseTimestampToSeconds } from './utils/time';
import { generateLeanReportPDF } from './utils/pdfGenerator';
import { FileDown } from 'lucide-react';

const App: React.FC = () => {
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [analysisResults, setAnalysisResults] = useState<ProcessStep[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const [activeSegment, setActiveSegment] = useState<{ start: number; end: number } | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Manage URL creation/destruction to prevent memory leaks
  useEffect(() => {
    if (!videoFile) {
      setVideoUrl(null);
      return;
    }
    const url = URL.createObjectURL(videoFile);
    setVideoUrl(url);
    
    // Reset video states on new file upload
    setPlayingIndex(null);
    setActiveSegment(null);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [videoFile]);

  const handleVideoAnalysis = async (file: File) => {
    setIsLoading(true);
    setError(null);
    setAnalysisResults([]);
    setVideoFile(file);

    try {
      const results = await analyzeVideo(file);
      setAnalysisResults(results);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
      setError(`Failed to analyze video. ${errorMessage}`);
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setVideoFile(null);
    setAnalysisResults([]);
    setError(null);
    setPlayingIndex(null);
    setActiveSegment(null);
  };

  const handleExportPDF = () => {
    if (analysisResults.length === 0) return;
    setIsExporting(true);
    try {
      const doc = generateLeanReportPDF(analysisResults, videoFile ? videoFile.name : 'process_video.mp4');
      const filename = videoFile 
        ? `${videoFile.name.substring(0, videoFile.name.lastIndexOf('.'))}_Lean_Analysis_Report.pdf`
        : 'Lean_Process_Analysis_Report.pdf';
      doc.save(filename);
    } catch (err) {
      console.error("Failed to generate PDF:", err);
      setError("Failed to generate PDF report. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  const handlePlaySegment = (index: number, startTimeStr: string, endTimeStr: string) => {
    const start = parseTimestampToSeconds(startTimeStr);
    let end = parseTimestampToSeconds(endTimeStr);

    if (videoRef.current) {
      // Handle play/pause toggle if they click the already active item
      if (playingIndex === index) {
        if (!videoRef.current.paused) {
          videoRef.current.pause();
          setPlayingIndex(null);
          setActiveSegment(null);
          return;
        }
      }

      if (end <= start) {
        end = start + 5.0; // Fail-safe: play for 5 seconds if end timestamp isn't parsed properly
      }

      videoRef.current.currentTime = start;
      videoRef.current.play().catch((err) => {
        console.error("Playback failed or was interrupted:", err);
      });
      setActiveSegment({ start, end });
      setPlayingIndex(index);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current && activeSegment) {
      const cur = videoRef.current.currentTime;
      // Pause if we are beyond structural segment endpoints
      if (cur >= activeSegment.end) {
        videoRef.current.pause();
        setPlayingIndex(null);
        setActiveSegment(null);
      }
    }
  };

  const handlePause = () => {
    setPlayingIndex(null);
    setActiveSegment(null);
  };

  const handleEnded = () => {
    setPlayingIndex(null);
    setActiveSegment(null);
  };

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      <Header />
      <main className="container mx-auto p-4 md:p-8">
        <div className="bg-white rounded-xl shadow-lg p-6 md:p-8 space-y-8">
          <div className="text-center">
            <h2 className="text-2xl md:text-3xl font-bold text-gray-800">Analyze Manufacturing Process</h2>
            <p className="text-gray-600 mt-2 max-w-2xl mx-auto">
              Upload a video of a work process. Our AI analyst will break it down into steps, classify each action, identify waste, and suggest improvements based on Lean principles.
            </p>
          </div>
          
          <VideoUpload 
            onUpload={handleVideoAnalysis} 
            isLoading={isLoading} 
            onReset={handleReset}
            hasVideoUploaded={!!videoFile}
          />

          {error && (
            <div className="bg-red-50 border-l-4 border-red-500 text-red-800 p-4 rounded-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3" role="alert">
              <div>
                <p className="font-bold">Analysis Error</p>
                <p className="text-sm mt-0.5">{error}</p>
              </div>
              {videoFile && !isLoading && (
                <button
                  onClick={() => handleVideoAnalysis(videoFile)}
                  className="shrink-0 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
                >
                  Retry Analysis
                </button>
              )}
            </div>
          )}

          {isLoading && (
            <div className="flex flex-col items-center justify-center text-center p-8 space-y-4">
              <Loader />
              <p className="text-lg font-semibold text-gray-700">Analyzing video...</p>
              <p className="text-gray-500">This may take a few minutes depending on the video length. Please wait.</p>
            </div>
          )}

          {videoUrl && !isLoading && (
            <div className={`grid grid-cols-1 ${analysisResults.length > 0 ? 'lg:grid-cols-3' : ''} gap-8 items-start`}>
              {/* Sticky Video Column */}
              <div className={`${analysisResults.length > 0 ? 'lg:col-span-1 lg:sticky lg:top-6' : 'max-w-2xl mx-auto w-full'}`}>
                <div className="space-y-4">
                  <h3 id="video-section-title" className="text-xl font-bold text-gray-800">Process Video Player</h3>
                  <VideoPlayer
                    videoUrl={videoUrl}
                    videoFile={videoFile}
                    videoRef={videoRef}
                    onTimeUpdate={handleTimeUpdate}
                    onPause={handlePause}
                    onEnded={handleEnded}
                    activeStep={playingIndex !== null ? analysisResults[playingIndex] : null}
                  />
                </div>
              </div>

              {/* Interactive Analysis Table Column */}
              {analysisResults.length > 0 && (
                <div className="lg:col-span-2 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gray-50 p-4 rounded-xl border border-gray-100">
                    <div>
                      <h3 id="table-section-title" className="text-xl font-bold text-gray-800 md:text-2xl">Lean Process Breakdown</h3>
                      <p className="text-xs text-gray-500 font-medium mt-0.5">Click play next to any step to analyze video timing segment</p>
                    </div>
                    
                    <button
                      id="export-pdf-report-btn"
                      onClick={handleExportPDF}
                      disabled={isExporting}
                      className="inline-flex items-center justify-center space-x-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold text-sm rounded-lg shadow-sm transition-all duration-150 active:scale-[0.98] cursor-pointer disabled:bg-gray-300 disabled:cursor-not-allowed hover:shadow"
                      title="Export compiled study results to presentable A4 PDF Report"
                    >
                      <FileDown className="w-4 h-4" />
                      <span>{isExporting ? "Exporting..." : "Export PDF Report"}</span>
                    </button>
                  </div>
                  
                  <AnalysisResultsTable
                    results={analysisResults}
                    playingIndex={playingIndex}
                    onPlaySegment={handlePlaySegment}
                  />
                </div>
              )}
            </div>
          )}

          {!isLoading && !error && analysisResults.length === 0 && !videoUrl && (
             <div className="text-center py-12 px-6 bg-gray-50 rounded-lg border border-dashed border-gray-200">
                <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4" />
                </svg>
                <h3 className="mt-2 text-lg font-medium text-gray-900">Waiting for video</h3>
                <p className="mt-1 text-sm text-gray-500">Upload a video file to begin the lean process analysis.</p>
            </div>
          )}
        </div>
      </main>
      <footer className="text-center p-4 text-sm text-gray-500 border-t border-gray-200 mt-12 bg-white">
        <p>&copy; {new Date().getFullYear()} Lean Process Analyzer. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default App;
