/**
 * Converts a timestamp string (e.g., '01:23.4', '00:01:23.400', '12.5', '00:05')
 * into numerical seconds for the HTML5 Video currentTime property.
 */
export const parseTimestampToSeconds = (timeStr: string): number => {
  if (!timeStr) return 0;
  
  // Clean string: remove any leading/trailing quotes or whitespace
  const cleanStr = String(timeStr).trim().replace(/['"“”]/g, '');
  
  // If it's already a clean decimal representing seconds (e.g. "12.5")
  if (/^\d+(\.\d+)?$/.test(cleanStr)) {
    return parseFloat(cleanStr);
  }
  
  const parts = cleanStr.split(':');
  
  // If no colons, parse directly
  if (parts.length === 1) {
    const val = parseFloat(parts[0]);
    return isNaN(val) ? 0 : val;
  }
  
  if (parts.length === 2) {
    // MM:SS or MM:SS.ms
    const minutes = parseFloat(parts[0]) || 0;
    const seconds = parseFloat(parts[1]) || 0;
    return (minutes * 60) + seconds;
  }
  
  if (parts.length === 3) {
    // HH:MM:SS or HH:MM:SS.ms
    const hours = parseFloat(parts[0]) || 0;
    const minutes = parseFloat(parts[1]) || 0;
    const seconds = parseFloat(parts[2]) || 0;
    return (hours * 3600) + (minutes * 60) + seconds;
  }
  
  return 0;
};
