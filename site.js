// Runs on every page of the site. Pages without the demo skip that part.
(function () {
  if (/Firefox\//.test(navigator.userAgent)) document.documentElement.classList.add('on-firefox');
  function get(id) { return document.getElementById(id); }

  // Phones have a share menu of their own. Elsewhere the link starts an email.
  document.querySelectorAll('.send').forEach(function (link) {
    link.addEventListener('click', function (event) {
      if (!navigator.share) return;
      event.preventDefault();
      navigator.share({ title: document.title, url: document.querySelector('link[rel=canonical]').href }).catch(function () {});
    });
  });

  // Bots collect addresses from pages, so this one is put together only when someone asks for it.
  var mail = document.querySelector('.mail');
  mail.hidden = false;
  mail.addEventListener('click', function () {
    var link = document.createElement('a');
    link.textContent = ['blinktype.support', 'gmail.com'].join(String.fromCharCode(64));
    link.href = 'mailto:' + link.textContent;
    mail.replaceWith(link);
    link.focus();
  });

  var demo = get('try');
  if (!demo) return;

  var lang = document.documentElement.lang;
  // What the demo says, by the page's language. {day} is the day the lamp ships.
  var say = {
    en: {
      replay: 'Replay', stop: 'Stop', play: 'Play', became: '{word} became {count} characters.',
      day: 'on {day}', start: 'Hi Maya,\n\n',
      '/ty': 'Thank you for writing, and I’m sorry about the lamp.',
      '/ship': 'A new lamp ships {day}, and I’ve refunded the postage.',
      '/sig': 'Best regards,\nSam'
    },
    de: {
      replay: 'Nochmal', stop: 'Stopp', play: 'Start', became: '{word} wurde zu {count} Zeichen.',
      day: 'am {day}', start: 'Hallo Maya,\n\n',
      '/ty': 'vielen Dank für Ihre Nachricht. Das mit der Lampe tut mir leid.',
      '/ship': 'Die neue Lampe geht {day}, in den Versand. Das Porto ist erstattet.',
      '/sig': 'Viele Grüße\nSam'
    },
    es: {
      replay: 'Repetir', stop: 'Parar', play: 'Ver', became: '{word} se convirtió en {count} caracteres.',
      day: 'el {day}', start: 'Hola, Maya:\n\n',
      '/ty': 'Gracias por escribirnos. Siento mucho lo de la lámpara.',
      '/ship': 'La nueva sale {day}. Ya te he devuelto los gastos de envío.',
      '/sig': 'Un saludo,\nSam'
    },
    'pt-BR': {
      replay: 'Repetir', stop: 'Parar', play: 'Ver', became: '{word} virou {count} caracteres.',
      day: 'na {day}', start: 'Olá, Maya!\n\n',
      '/ty': 'Agradeço a mensagem e sinto muito pela luminária.',
      '/ship': 'A nova será enviada {day}. O frete já foi reembolsado.',
      '/sig': 'Atenciosamente,\nSam'
    },
    fr: {
      replay: 'Revoir', stop: 'Arrêter', play: 'Lancer', became: '{word} est devenu {count} caractères.',
      day: '{day}', start: 'Bonjour Maya,\n\n',
      '/ty': 'Merci pour votre message, et toutes mes excuses pour la lampe.',
      '/ship': 'La nouvelle part {day}. Les frais de port sont remboursés.',
      '/sig': 'Cordialement,\nSam'
    }
  }[lang];

  // Two working days from now, as {{date:+2b}} gives in the extension.
  var day = new Date();
  for (var left = 2; left;) { day.setDate(day.getDate() + 1); if (day.getDay() % 6) left--; }
  // English dates follow the visitor's own country.
  var region = lang !== 'en' ? lang : /^en\b/.test(navigator.language) ? navigator.language : 'en-GB';
  var ships = say.day.replace('{day}', day.toLocaleDateString(region, { weekday: 'long', day: 'numeric', month: 'long' }).replace('. ', '.\u00a0'));
  document.querySelector('[data-day]').textContent = ships;

  var box = get('reply'), echo = get('echo'), again = get('again'), does = get('does');
  var chips = document.querySelectorAll('[data-word]');
  var START = say.start;
  var texts = { '/ty': say['/ty'], '/ship': say['/ship'].replace('{day}', ships), '/sig': say['/sig'] };
  // The reply it writes: each shortcut, with what is typed before it.
  var PARTS = [['', '/ty'], [' ', '/ship'], ['\n\n', '/sig']];
  var WHOLE = START + PARTS.map(function (part) { return part[0] + texts[part[1]]; }).join('');
  var keys = 0, timer = 0, playing = false;
  // Turns the shortcut a button has just typed into its text.
  var land = null;

  function owned() { return demo.classList.contains('auto'); }

  function count() {
    var chars = Math.max(0, box.value.length - START.length);
    var most = Math.max(chars, keys, WHOLE.length - START.length);
    get('keys').textContent = keys;
    get('chars').textContent = chars;
    get('keys-bar').style.width = 100 * keys / most + '%';
    get('chars-bar').style.width = 100 * chars / most + '%';
  }

  // Copies the text to the layer under the box, with one part of it marked.
  function paint(from, to, tag, name) {
    echo.textContent = box.value.slice(0, from);
    if (to > from) {
      var part = document.createElement(tag);
      part.className = name || '';
      part.textContent = box.value.slice(from, to);
      echo.append(part, box.value.slice(to));
    }
    if (owned()) {
      var cursor = document.createElement('i');
      cursor.className = 'cursor blink';
      echo.append(cursor);
    }
    echo.scrollTop = box.scrollTop;
  }

  // Turns the shortcut that ends at this point, and the space after it, into its text.
  function expand(at) {
    var typed = box.value.slice(0, at).match(/(?:^|\s)(\/[a-z]+) $/);
    var text = typed && texts[typed[1]];
    if (!text) return '';
    var from = at - typed[1].length - 1;
    box.setRangeText(text, from, at, 'end');
    paint(from, from + text.length, 'mark');
    return say.became.replace('{word}', typed[1]).replace('{count}', text.length);
  }

  function now(word) {
    chips.forEach(function (chip) { chip.classList.toggle('now', chip.dataset.word === word); });
  }

  function press(key) {
    keys++;
    box.value += key;
    if (key !== ' ' || !expand(box.value.length)) {
      var end = box.value.length, word = box.value.match(/\/[a-z]*$/);
      paint(word ? end - word[0].length : end, end, 'span', 'typing');
    }
    count();
  }

  // The finished reply, as the demo leaves it.
  function finish() {
    clearTimeout(timer);
    playing = false;
    demo.classList.add('auto');
    does.textContent = say.replay;
    box.value = WHOLE;
    keys = PARTS.reduce(function (sum, part) { return sum + part[0].length + part[1].length + 1; }, 0);
    now('');
    count();
  }

  // An empty reply: for the demo to write in, or for the visitor.
  function clear(mine) {
    clearTimeout(timer);
    land = null;
    get('said').textContent = '';
    playing = !mine;
    demo.classList.toggle('auto', !mine);
    does.textContent = mine ? say.replay : say.stop;
    box.value = START;
    keys = 0;
    now('');
    paint(START.length, START.length);
    count();
  }

  // Writes the reply one key at a time.
  function play() {
    clear(false);
    var steps = [];
    PARTS.forEach(function (part, index) {
      (part[0] + part[1]).split('').forEach(function (key, at) {
        steps.push([at ? 130 : index ? 1100 : 1300, function () { now(part[1]); press(key); }]);
      });
      steps.push([420, function () { press(' '); }]);
    });
    steps.push([700, finish]);
    (function next() {
      var step = steps.shift();
      if (step) timer = setTimeout(function () { step[1](); next(); }, step[0]);
    })();
  }

  again.addEventListener('click', function () {
    if (!playing) return play();
    finish();
    paint(WHOLE.length, WHOLE.length);
  });
  // Stops the demo and hands the visitor an empty reply.
  function take() {
    clear(true);
    box.focus();
    box.setSelectionRange(START.length, START.length);
  }
  box.addEventListener('mousedown', function (event) {
    if (!owned()) return;
    event.preventDefault();
    take();
  });
  // Tabbing into it too. A window that is not active may skip the focus event, so a key also counts.
  ['focus', 'keydown'].forEach(function (name) {
    box.addEventListener(name, function () { if (owned()) take(); });
  });
  box.addEventListener('scroll', function () { echo.scrollTop = box.scrollTop; });
  box.addEventListener('input', function () {
    keys++;
    var done = expand(box.selectionStart);
    if (done) get('said').textContent = done;
    else paint(box.value.length, box.value.length);
    count();
  });

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      // A quick second press does not wait for the one before it.
      if (land) land();
      var word = chip.dataset.word;
      // A reply that is signed, or has this text already, is finished, so the next one starts.
      if (owned() || box.value.trimEnd().endsWith(texts['/sig']) || box.value.includes(texts[word])) clear(true);
      var gap = !box.value || /\s$/.test(box.value) ? '' : word === '/sig' ? '\n\n' : ' ';
      box.value += gap + word;
      keys += gap.length + word.length;
      box.scrollTop = box.scrollHeight;
      count();
      land = function () {
        clearTimeout(timer);
        land = null;
        box.value += ' ';
        keys++;
        get('said').textContent = expand(box.value.length);
        box.scrollTop = box.scrollHeight;
        count();
      };
      // Time to read the shortcut before it turns into the text.
      timer = setTimeout(land, 500);
    });
  });

  // The demo waits until it can be seen, and the last cursor does too.
  if (!window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    finish();
    paint(WHOLE.length, WHOLE.length);
    return;
  }
  clear(false);
  playing = false;
  does.textContent = say.play;
  new IntersectionObserver(function (seen, watch) {
    if (!seen[0].isIntersecting) return;
    watch.disconnect();
    if (owned()) play();
  }, { threshold: 0.35 }).observe(demo);
  new IntersectionObserver(function (seen) {
    if (seen[0].isIntersecting) seen[0].target.classList.add('blink');
  }).observe(get('last-cursor'));
})();
