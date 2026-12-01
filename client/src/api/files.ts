import { api } from './index';

export interface FileItem {
    id: string;
    shortId: string;
    originalName: string;
    mimeType: string;
    size: number;
    createdAt: string;
    downloadCount: number;
    maxDownloads: number | null;
    expiresAt: string | null;
    accessType: string;
    hasPassword: boolean;
}
export const uploadFile = (formData: FormData) => {
    return api.post('/api/files/upload', formData);
};

export const getHistory = () => api.get<{ history: FileItem[] }>('/api/files/my-history');