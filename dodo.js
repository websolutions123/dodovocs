// Dodo – das Maskottchen. Flacher Cartoon-Stil, Stimmungen: happy, joy, sad, think.
function dodoSVG(mood = 'happy') {
  const body = '#8193AB', bodyDark = '#6B7D96', belly = '#C9D4E2';
  const eyesNormal = (look = 0, lookY = 0) => `
    <circle cx="110" cy="60" r="11" fill="#fff"/>
    <circle cx="135" cy="58" r="9.5" fill="#fff"/>
    <circle cx="${112 + look}" cy="${61 + lookY}" r="6" fill="#1E2433"/>
    <circle cx="${137 + look}" cy="${59 + lookY}" r="5.2" fill="#1E2433"/>
    <circle cx="${114 + look}" cy="${58.5 + lookY}" r="2" fill="#fff"/>
    <circle cx="${139 + look}" cy="${56.8 + lookY}" r="1.7" fill="#fff"/>`;
  const eyesJoy = `
    <path d="M101 62 q9 -11 18 0" stroke="#1E2433" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M127 60 q8 -10 16 0" stroke="#1E2433" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  const browsSad = `
    <path d="M100 45 l16 5" stroke="#4A5872" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M142 44 l-12 5" stroke="#4A5872" stroke-width="3.5" stroke-linecap="round"/>`;
  const eyes = mood === 'joy' ? eyesJoy
    : mood === 'sad' ? eyesNormal(-1, 3) + browsSad
    : mood === 'think' ? eyesNormal(1, -3)
    : eyesNormal(1, 0);
  const sparkles = mood === 'joy' ? `
    <g class="sparkles" fill="#FFC94A">
      <path d="M30 40 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4z"/>
      <path d="M178 30 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3z"/>
      <path d="M176 140 l3 6 l6 3 l-6 3 l-3 6 l-3 -6 l-6 -3 l6 -3z"/>
    </g>` : '';
  const thinkDots = mood === 'think' ? `
    <g fill="#B8C3D3"><circle cx="160" cy="34" r="4"/><circle cx="172" cy="22" r="6"/><circle cx="186" cy="8" r="7"/></g>` : '';

  return `<svg class="dodo ${mood}" viewBox="0 0 200 210" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Dodo">
    <ellipse cx="102" cy="200" rx="52" ry="7" fill="rgba(30,36,51,.08)"/>
    ${sparkles}${thinkDots}
    <g class="dodo-body">
      <!-- Schwanzfedern -->
      <g class="tail" fill="#F1F4F9">
        <path d="M54 112 C34 104 26 86 32 72 C40 84 50 90 62 94Z"/>
        <path d="M52 126 C30 126 16 112 16 96 C28 106 42 110 56 110Z"/>
        <path d="M60 100 C52 82 56 64 68 56 C68 72 70 84 76 94Z"/>
      </g>
      <!-- Füße -->
      <g fill="#F2A93B">
        <rect x="82" y="166" width="9" height="22" rx="4.5"/>
        <rect x="114" y="166" width="9" height="22" rx="4.5"/>
        <path d="M70 194 q16 -14 32 0 z"/>
        <path d="M102 194 q16 -14 32 0 z"/>
      </g>
      <!-- Körper -->
      <path d="M50 132 C50 94 80 78 110 82 C148 86 162 118 156 146 C150 174 124 186 102 186 C72 186 50 166 50 132Z" fill="${body}"/>
      <ellipse cx="114" cy="146" rx="33" ry="31" fill="${belly}"/>
      <path d="M96 128 q6 4 12 0 M106 140 q6 4 12 0 M118 128 q6 4 12 0" stroke="#B3C0D2" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <!-- Flügel -->
      <g class="wing">
        <path d="M64 124 C68 104 94 102 100 122 C104 140 88 158 72 152 C62 148 62 136 64 124Z" fill="${bodyDark}"/>
        <path d="M74 132 q8 6 16 2 M74 142 q7 5 14 2" stroke="#8597B0" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      </g>
      <!-- Kopf -->
      <path d="M86 98 C80 70 92 34 120 32 C146 30 158 54 152 76 C148 92 132 104 112 106Z" fill="${body}"/>
      <g fill="${body}">
        <path d="M112 36 C106 22 112 12 124 12 C118 18 118 26 122 34Z"/>
        <path d="M122 36 C122 24 132 18 142 22 C134 24 130 30 130 38Z"/>
      </g>
      <ellipse cx="102" cy="78" rx="7" ry="4.5" fill="#FF9AA8" opacity=".55"/>
      ${eyes}
      <!-- Schnabel -->
      <path d="M126 74 C138 64 164 64 176 78 C184 88 182 102 170 104 C166 98 162 94 154 94 C144 94 134 96 128 90 C122 86 122 78 126 74Z" fill="#F7D57E"/>
      <path d="M166 78 C180 82 184 98 170 104 C171 96 169 88 162 83Z" fill="#E59A36"/>
      <path d="M131 86 C143 90 154 90 164 87" stroke="#C98A2C" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <ellipse cx="150" cy="75" rx="3" ry="1.6" fill="#C98A2C"/>
    </g>
  </svg>`;
}
