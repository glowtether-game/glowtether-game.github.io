/** M3U8 playlist text */
export const m3u = (ts) => '#EXTM3U\r\n' + ts.map((t) => `#EXTINF:${Math.round(t.sec) || -1},${t.artist ? t.artist + ' - ' : ''}${t.name}\r\n${/^[A-Za-z]:/.test(t.path) ? t.path.replace(/\//g, '\\') : t.path}`).join('\r\n') + '\r\n';
