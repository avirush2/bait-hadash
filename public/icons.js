// אייקונים בקו דק לתגובות בלי מילים. המפתחות תואמים ל-C.reactions.
// הצבע בא מהכפתור (currentColor), כך שהאייקון מתהפך ללבן כשהכפתור נבחר.
const PATHS = {
  inspired: '<path d="M11 3c.6 4.4 1.6 5.4 6 6-4.4.6-5.4 1.6-6 6-.6-4.4-1.6-5.4-6-6 4.4-.6 5.4-1.6 6-6Z"/>'
    + '<path d="M18.5 14.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5Z"/>'
    + '<circle cx="5" cy="18.5" r=".9"/>',
  thanks: '<path d="M12 11c-2.6-1.9-4-3.1-4-4.7a2 2 0 0 1 4-.6 2 2 0 0 1 4 .6c0 1.6-1.4 2.8-4 4.7Z"/>'
    + '<path d="M3 14.5h3.2l2.6 1.7h4.4a1.5 1.5 0 0 1 0 3H9.8"/>'
    + '<path d="M3 20.5h10.4l6.6-4.4a1.6 1.6 0 0 0-1.9-2.6l-3.9 2.5"/>',
  relate: '<circle cx="9" cy="7.5" r="2.6"/><circle cx="15.6" cy="8.6" r="2.3"/>'
    + '<path d="M3.8 20c0-3.5 2.3-6.2 5.2-6.2s5.2 2.7 5.2 6.2"/>'
    + '<path d="M13 14.4c.8-.4 1.7-.6 2.6-.6 2.6 0 4.6 2.5 4.6 5.6"/>',
  // סקרן ולא עצוב: גבה אחת מורמת וחיוך קטן
  ponder: '<circle cx="12" cy="12" r="8.5"/>'
    + '<path d="M8.3 8.3h2M14 8.1q1.2-1.1 2.6-.4"/>'
    + '<circle cx="9.4" cy="10.6" r=".7"/><circle cx="15.2" cy="10.6" r=".7"/>'
    + '<path d="M9.6 14.9q2.4 1.2 4.8-.2"/>',
  challenge: '<path d="M3 20.5h4.5v-4.2H12v-4.2h4.5V7.9H21"/><path d="M17.5 3.5h3.5V7"/>',
};

const svg = inner => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" '
  + 'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + inner + '</svg>';

// מחזיר רכיב עם האייקון, או null אם אין אייקון למפתח הזה
export function reactionIcon(kind) {
  if (!PATHS[kind]) return null;
  const holder = document.createElement('span');
  holder.className = 'icon';
  holder.innerHTML = svg(PATHS[kind]);
  return holder;
}
