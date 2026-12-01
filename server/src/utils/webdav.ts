import { createClient } from 'webdav';

export const nextcloudClient = createClient(
    'http://localhost:8080/remote.php/dav/files/admin/',
    {
        username: 'admin',
        password: 'secretpassword',
    }
);