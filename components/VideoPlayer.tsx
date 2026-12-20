import React from 'react';
import { Film } from 'lucide-react';
import { ProcessStep } from '../types';

interface VideoPlayerProps {
  videoUrl: string | null;
  videoFile: File | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onTimeUpdate: () => void;
  onPause: () => void;
  onEnded: () => void;
  activeStep: ProcessStep | null;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  videoUrl,
  videoFile,
  videoRef,
  onTimeUpdate,
  onPause,
  onEnded,
  activeStep,
}) => {
  if (!videoUrl) {
    return null;
  }

  return (
    <div id="video-player-container" className="bg-gray-900 rounded-xl p-4 shadow-md text-white space-y-3">
      <div className="flex items-center justify-between border-b border-gray-800 pb-2">
        <div className="flex items-center space-x-2 text-sm font-medium text-gray-300">
          <Film className="w-4 h-4 text-blue-400" />
          <span className="truncate max-w-[200px] md:max-w-xs">{videoFile?.name || 'Process Video'}</span>
        </div>
        {activeStep && (
          <span className="px-2 py-0.5 text-xs bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-full animate-pulse">
            Active Segment
          </span>
        )}
      </div>

      <div className="relative aspect-video bg-black rounded-lg overflow-hidden border border-gray-800">
        <video
          id="process-video-player"
          ref={videoRef}
          src={videoUrl}
          controls
          className="w-full h-full object-contain"
          onTimeUpdate={onTimeUpdate}
          onPause={onPause}
          onEnded={onEnded}
        />
      </div>

      {activeStep ? (
        <div className="bg-gray-800/60 rounded-lg p-3 border border-gray-700/50 space-y-1">
          <div className="flex justify-between items-start">
            <span className="text-xs font-mono text-blue-300 bg-blue-900/50 px-1.5 py-0.5 rounded">
              {activeStep.startTime} &rarr; {activeStep.endTime}
            </span>
            <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
              activeStep.category === 'Value-Added' ? 'bg-green-950/80 text-green-400 border border-green-800' :
              activeStep.category === 'Incidental Waste' ? 'bg-yellow-950/80 text-yellow-400 border border-yellow-800' :
              'bg-red-950/80 text-red-400 border border-red-800'
            }`}>
              {activeStep.category}
            </span>
          </div>
          <p className="text-sm font-medium text-white line-clamp-2 mt-1">{activeStep.description}</p>
          {activeStep.wasteType && activeStep.wasteType.toLowerCase() !== 'n/a' && (
            <p className="text-xs text-red-300">
              <span className="font-semibold text-red-400">Waste Type:</span> {activeStep.wasteType}
            </p>
          )}
        </div>
      ) : (
        <div className="py-2 text-center text-xs text-gray-400 italic">
          Click the play button next to any process step row to play that specific segment
        </div>
      )}
    </div>
  );
};
