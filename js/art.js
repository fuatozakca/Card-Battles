/* Aksiyon kartı çizimleri ve kart tipi ikonları (kendi çizimimiz, düz vektör) */
(function () {
  "use strict";
  var K = "#10131a", W = "#fff";
  function svg(b) { return '<svg class="art" viewBox="0 0 300 190" aria-hidden="true" fill="none" stroke="' + K + '" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">' + b + "</svg>"; }
  var bolt = '<path d="M24 0 0 44h19l-8 38 36-52H27l9-30z" fill="#ffc800" stroke-width="6"/>';
  var star = '<path d="M0-24 7-8 24-7 11 5 15 22 0 13-15 22-11 5-24-7-7-8z" fill="#10131a" stroke="none"/>';
  window.CB_ART = {
    STEAL: svg(
      '<g transform="rotate(-13 92 100)"><rect x="46" y="36" width="92" height="128" rx="10" fill="#ffc800"/><g transform="translate(84 100)">' + star + "</g></g>" +
      '<path d="M304 48 218 62v92l86 20z" fill="#1746d1"/><path d="M240 84l44-7M240 104l50-3M240 124l44 5" stroke="' + W + '" stroke-width="5"/>' +
      '<path d="M204 150c-26 14-58 20-76 12-10-5-7-20 5-21l40-5z" fill="' + W + '"/>' +
      '<path d="M206 64h-38c-12 0-18 8-18 18v46c0 14 10 22 24 22h32z" fill="' + W + '"/>' +
      [62, 83, 104, 125].map(function (y, i) { return '<rect x="' + [104, 94, 97, 110][i] + '" y="' + y + '" width="' + [78, 88, 84, 68][i] + '" height="21" rx="10.5" fill="' + W + '"/>'; }).join("") +
      '<rect x="200" y="56" width="26" height="104" rx="6" fill="#d2223a"/>'),
    GIFT: svg(
      '<path d="M84 92h132v82H84z" fill="' + W + '"/><path d="M136 92h28v82h-28z" fill="#d2223a"/><path d="M72 62h156v32H72z" fill="' + W + '"/><path d="M134 62h32v32h-32z" fill="#d2223a"/>' +
      '<path d="M146 58C122 64 86 58 88 36c2-22 42-14 58 22z" fill="#d2223a"/><path d="M154 58c24 6 60 0 58-22-2-22-42-14-58 22z" fill="#d2223a"/><path d="M108 42c10-2 20 4 28 12M192 42c-10-2-20 4-28 12" stroke-width="5"/>' +
      '<rect x="138" y="46" width="24" height="20" rx="6" fill="' + K + '"/><path d="M98 112h20M98 128h12M202 158h-20M202 142h-12M36 80l18 8M34 122h20M264 80l-18 8M266 122h-20" stroke-width="5"/>'),
    OOPS: svg(
      '<g transform="translate(-12 4) rotate(-9 110 100)"><path d="M146 22A76 76 0 1 0 146 174l-14-36 18-22-20-26 20-30z" fill="' + W + '"/><path d="M100 60C74 76 72 118 96 138" stroke-width="5"/></g>' +
      '<g transform="translate(12 4) rotate(10 200 100)"><path d="M156 22A76 76 0 1 1 156 174l-14-36 18-22-20-26 20-30z" fill="' + W + '"/><path d="M202 60c26 16 28 58 4 78" stroke-width="5"/></g>' +
      '<path d="M140 176l14-10 8 14zM112 14l10 12M150 6v14M190 14l-10 12" fill="' + W + '" stroke-width="5"/>'),
    DOUBLE: svg(
      '<g transform="rotate(-12 110 110)"><rect x="56" y="34" width="98" height="136" rx="11" fill="' + W + '"/><g transform="translate(82 61)">' + bolt + "</g></g>" +
      '<g transform="rotate(11 196 110)"><rect x="146" y="30" width="98" height="136" rx="11" fill="' + K + '"/><rect x="156" y="40" width="78" height="116" rx="6" stroke="' + W + '" stroke-width="3"/><g transform="translate(172 57)">' + bolt + "</g></g>"),
    icon: function (t) {
      var p = {
        SITUATION: '<path d="M4 5h16v11h-9l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>', TRANSLATE: '<path d="M4 9h14l-4-4M20 15H6l4 4"/>',
        ASK: '<path d="M8 9a4 4 0 1 1 5.500 3.700c-1 .5-1.500 1-1.500 2.300"/><path d="M12 19v.1"/>', CHANGE: '<path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3"/>',
        REPLY: '<path d="M10 6 4 11l6 5v-3c5 0 8 1 10 5 0-6-3-10-10-10z"/>', REVIEW: '<path d="M5 12a7 7 0 1 0 2-5L4 9M4 4v5h5"/>' }[t] || '<path d="M5 12h14"/>';
      return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round">' + p + "</svg>";
    }
  };
})();
