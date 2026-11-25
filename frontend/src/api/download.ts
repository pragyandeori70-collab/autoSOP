import api from './client';

/** Download a file from the API, using the sign-in token. */
export async function downloadFile(url: string, fallbackName: string) {
  try {
    const res = await api.get(url, { responseType: 'blob' });
    const disposition: string = res.headers['content-disposition'] || '';
    const match = disposition.match(/filename="?([^"]+)"?/);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(res.data);
    link.download = match ? match[1] : fallbackName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
  } catch (err: any) {
    // Errors arrive as a blob too, so read the message out of it.
    let message = 'The download did not work.';
    try {
      message = JSON.parse(await err.response.data.text()).error || message;
    } catch {
      /* keep default */
    }
    throw new Error(message);
  }
}
