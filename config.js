/* ─────────────────────────────────────────────────────────────────────
   DJ DK EXPERIENCE · mídias substituíveis
   Troque arquivos aqui sem mexer no resto do site.

   ÁUDIO  → coloque o arquivo em audio/ e preencha `src`
            (ex.: 'audio/starboy.mp3'). Vazio = prévia sintetizada.
   VÍDEO  → coloque o arquivo em video/ e preencha `video`
            (mp4/webm, sem áudio). Vazio = usa a foto de `poster`.
   ───────────────────────────────────────────────────────────────────── */
window.DK_MEDIA = {
  fadeBeats: 1,     // a faixa que sai some em 1 batida, a partir da batida em que a nova entra
  settle: 0.35,     // espera antes de trocar ao rolar rápido (evita faixas sobrepostas)

  // src: arquivo já cortado no ponto de entrada · bpm / first: grade de batidas
  // (first = segundo da 1ª batida no arquivo). Medido com tools/bpm.html.
  // drop (Starboy): segundo da 1ª batida forte; a foto da intro é revelada nele.
  tracks: {
    starboy:  { title: 'Starboy',              artist: 'The Weeknd feat. Daft Punk',      src: 'audio/starboy.mp3',  bpm: 93,  first: .238, drop: 5.36, preview: 'pop' },
    caetano:  { title: 'Caetano Veloso',       artist: 'Ornella, William Ribeiro',        src: 'audio/caetano.mp3',  bpm: 121, first: .058, preview: 'brasilidades' },
    hold:     { title: 'World, Hold On',       artist: 'Bob Sinclar',                     src: 'audio/hold.mp3',     bpm: 127, first: .325, preview: 'house' },
    rabetao:  { title: 'Rabetão de Terremoto', artist: '',                                src: 'audio/rabetao.mp3',  bpm: 130, first: 0,    preview: 'funk' },
    nsn:      { title: 'Never Say Never',      artist: 'Justin Bieber feat. Jaden Smith', src: 'audio/nsn.mp3',      bpm: 97,  first: .435, preview: 'hiphop' },
    donjulio: { title: 'Don Julio',            artist: '',                                src: 'audio/donjulio.mp3', bpm: 135, first: .435, preview: 'reggaeton' }
  },

  // Seletor giratório do Open Format (ordem = ordem da rolagem)
  stations: [
    { n: '01', genre: 'Pop',          track: 'starboy', photo: 'img/st-pop.webp',    color: '#ff2fa8', color2: '#2f7bff' },
    { n: '02', genre: 'Brasilidades', track: 'caetano', photo: 'img/st-brasil.webp', color: '#ffb23e', color2: '#18d68f' },
    { n: '03', genre: 'House',        track: 'hold',    photo: 'img/st-house.webp',  color: '#36d6ff', color2: '#7a5cff' },
    { n: '04', genre: 'Funk',         track: 'rabetao', photo: 'img/st-funk.webp',   color: '#ff3d5a', color2: '#b03cff' }
  ],

  // Quem é DK?: uma foto por estrofe (01, 02, 03). pos = enquadramento (x% y%)
  quem: [
    { photo: 'img/p3-photo.webp', pos: '50% 22%', alt: 'DK de camiseta preta e colar, estendendo a mão para a câmera' },
    { photo: 'img/quem-2.webp',   pos: '50% 30%', alt: 'DK tocando na mesa, sob luzes azuis e roxas' },
    { photo: 'img/quem-3.webp',   pos: '45% 20%', alt: 'DK na CDJ, de camiseta Hello Kitty, fazendo sinal de paz sobre o olho' }
  ],

  // Live Experience: performance → fragmentação (4) → pista
  live: {
    performance: { video: 'video/live-perf.mp4', poster: 'img/live-perf.webp', alt: 'DK tocando sob lasers azuis' },
    fragments: [
      { video: 'video/live-frag-1.mp4', poster: 'img/live-frag-1.webp', alt: 'Close de DK' },
      { video: 'video/live-frag-2.mp4', poster: 'img/live-frag-2.webp', alt: 'DK tocando entre partículas rosa' },
      { video: 'video/live-frag-3.mp4', poster: 'img/live-frag-3.webp', alt: 'Mão de DK na CDJ' },
      { video: 'video/live-frag-4.mp4', poster: 'img/live-frag-4.webp', alt: 'DK em frente à pista em luz vermelha' }
    ],
    crowd: { video: 'video/live-crowd.mp4', poster: 'img/live-crowd.webp', alt: 'Pista lotada pulando sob luz rosa' }
  }
};
