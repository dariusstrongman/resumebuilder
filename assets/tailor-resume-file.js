// The reader itself is file-reader.js, shared by every page that takes a file (12-31).
import './file-reader.js?v=1231read';

export const readResume = (file) => window.ATSReader.read(file);
