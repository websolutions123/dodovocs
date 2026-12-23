// Dodo – das Maskottchen. Jede Pose ist ein eigenes Bild in img/dodo/.
const DODO_POSES = [
  'wave', 'welcome', 'thumbs', 'excited', 'laugh', 'shy', 'sad', 'think', 'idea', 'cards',
  'write', 'listen', 'sing', 'read', 'check', 'dance', 'fire', 'trophy', 'sleep',
];

function dodoImg(pose = 'wave', cls = '') {
  return `<img class="dodo ${cls}" src="img/dodo/${pose}.webp" alt="" draggable="false">`;
}

// Zufällige Pose aus einer Liste, z. B. fürs Lob nach einer richtigen Antwort
const dodoPick = (...poses) => poses[Math.floor(Math.random() * poses.length)];

// Alle Posen vorladen, damit beim Wechsel nichts aufblitzt
window.addEventListener('load', () => DODO_POSES.forEach((p) => { new Image().src = `img/dodo/${p}.webp`; }));
