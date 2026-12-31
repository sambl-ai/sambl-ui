import { createRoot } from 'react-dom/client';
import { attachPreview } from './preview-document';

const element = document.getElementById('root');
if (!element) throw new Error('Missing preview root');
const root = createRoot(element);
attachPreview(root);
