
import React, { useState, useRef, useCallback } from 'react';

interface VideoUploadProps {
  onUpload: (file: File) => void;
  isLoading: boolean;
  onReset: () => void;
  hasVideoUploaded: boolean;
}

const MAX_FILE_SIZE_MB = 500;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

export const VideoUpload: React.FC<VideoUploadProps> = ({ 
  onUpload, 
  isLoading, 
  onReset,
  hasVideoUploaded
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setError(`File is too large. Please select a video under ${MAX_FILE_SIZE_MB}MB.`);
        setSelectedFile(null);
      } else {
        setError(null);
        setSelectedFile(file);
      }
    }
  };

  const handleAnalyzeClick = () => {
    if (selectedFile) {
      onUpload(selectedFile);
    } else {
      setError('Please select a video file first.');
    }
  };

  const handleResetClick = () => {
    setSelectedFile(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onReset();
  };

  const handleDrop = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const file = event.dataTransfer.files?.[0];
    if (file && file.type.startsWith('video/')) {
       if (file.size > MAX_FILE_SIZE_BYTES) {
        setError(`File is too large. Please select a video under ${MAX_FILE_SIZE_MB}MB.`);
        setSelectedFile(null);
      } else {
        setError(null);
        setSelectedFile(file);
      }
    } else {
        setError('Invalid file type. Please drop a video file.');
    }
  }, []);

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div className="flex flex-col items-center w-full space-y-4">
       <div 
        className="w-full max-w-xl p-8 border-2 border-dashed border-gray-300 rounded-lg text-center cursor-pointer hover:border-blue-500 bg-gray-50 transition-colors"
        onClick={() => fileInputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
      >
        <input
          type="file"
          accept="video/*"
          ref={fileInputRef}
          onChange={handleFileChange}
          className="hidden"
          disabled={isLoading}
        />
        <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
        </svg>
        <p className="mt-2 text-gray-600 font-medium">
          {selectedFile ? selectedFile.name : `Drag & drop a video file, or click to browse`}
        </p>
        <p className="text-sm text-gray-500 mt-1">Max file size: {MAX_FILE_SIZE_MB}MB</p>
      </div>
      {error && <p className="text-red-500 text-sm">{error}</p>}
      
      <div className="flex items-center space-x-4">
        <button
          onClick={handleAnalyzeClick}
          disabled={isLoading || !selectedFile}
          className="px-8 py-3 bg-blue-600 text-white font-semibold rounded-lg shadow-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-all hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50"
        >
          {isLoading ? 'Analyzing...' : 'Analyze Video'}
        </button>

        {(selectedFile || hasVideoUploaded) && (
          <button
            onClick={handleResetClick}
            disabled={isLoading}
            className="px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-lg border border-gray-300 shadow-sm disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed transition-all hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-opacity-50"
          >
            Reset
          </button>
        )}
      </div>
    </div>
  );
};
