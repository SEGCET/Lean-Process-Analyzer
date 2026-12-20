import React from 'react';
import { ProcessStep, StepCategory } from '../types';
import { Play, Pause, Video } from 'lucide-react';

interface AnalysisResultsTableProps {
  results: ProcessStep[];
  playingIndex: number | null;
  onPlaySegment: (index: number, startTime: string, endTime: string) => void;
}

const getCategoryChipClass = (category: StepCategory): string => {
  switch (category) {
    case StepCategory.VALUE_ADDED:
      return 'bg-green-50 text-green-700 border-green-200';
    case StepCategory.INCIDENTAL_WASTE:
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case StepCategory.WASTE:
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-gray-50 text-gray-700 border-gray-200';
  }
};

export const AnalysisResultsTable: React.FC<AnalysisResultsTableProps> = ({
  results,
  playingIndex,
  onPlaySegment,
}) => {
  if (results.length === 0) {
    return null;
  }

  return (
    <div id="results-table-container" className="overflow-x-auto bg-white rounded-xl shadow-md border border-gray-100">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th scope="col" className="w-16 px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">Play</th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Time Track</th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Process Step Description</th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Lean Category</th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Waste Type</th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Actionable Improvement Suggestion</th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {results.map((step, index) => {
            const isPlaying = index === playingIndex;
            return (
              <tr 
                key={index} 
                className={`transition-all duration-150 ${
                  isPlaying 
                    ? 'bg-blue-50/80 hover:bg-blue-100/90 font-medium' 
                    : 'hover:bg-gray-50'
                }`}
              >
                <td className="px-4 py-4 whitespace-nowrap text-center">
                  <button
                    id={`play-btn-${index}`}
                    onClick={() => onPlaySegment(index, step.startTime, step.endTime)}
                    className={`p-2.5 rounded-full transition-all duration-200 flex items-center justify-center mx-auto ${
                      isPlaying 
                        ? 'bg-blue-600 text-white shadow-md ring-4 ring-blue-100 hover:bg-blue-700' 
                        : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                    }`}
                    title={isPlaying ? "Playing segment" : "Play segment video clip"}
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4 fill-current animate-pulse" />
                    ) : (
                      <Play className="w-4 h-4 fill-current" />
                    )}
                  </button>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-gray-700">
                  <button 
                    onClick={() => onPlaySegment(index, step.startTime, step.endTime)}
                    className={`flex items-center space-x-1.5 font-bold hover:underline transition-all text-left ${
                      isPlaying ? 'text-blue-700' : 'text-blue-600 hover:text-blue-800'
                    }`}
                  >
                    <Video className={`w-4 h-4 flex-shrink-0 ${isPlaying ? 'animate-bounce text-blue-600' : 'text-blue-500'}`} />
                    <span>{step.startTime} &rarr; {step.endTime}</span>
                  </button>
                </td>
                <td className={`px-6 py-4 text-sm leading-relaxed max-w-xs ${isPlaying ? 'text-blue-900 font-semibold' : 'text-gray-800'}`}>
                  {step.description}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`inline-flex items-center px-3 py-1 text-xs font-bold rounded-full border ${getCategoryChipClass(step.category)}`}>
                    {step.category}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold">
                  {step.wasteType && step.wasteType.toLowerCase() !== 'n/a' ? (
                    <span className="text-red-600 bg-red-50 border border-red-100 px-2 py-0.5 rounded">
                      {step.wasteType}
                    </span>
                  ) : (
                    <span className="text-gray-400 font-normal">-</span>
                  )}
                </td>
                <td className={`px-6 py-4 text-sm leading-relaxed max-w-md ${isPlaying ? 'text-blue-950 font-medium' : 'text-gray-700'}`}>
                  {step.suggestion}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
