// The address opens with the letters in a picture. Neither the letters nor the address stand in this
// code: the answer is turned into a key, and only the right key opens what tools/build_contact.py sealed.

import { length, pictures, rounds } from './contact.json';

const $ = (id) => document.getElementById(id);
const bytes = (text) => Uint8Array.from(atob(text), (sign) => sign.charCodeAt(0));

async function unseal({ salt, nonce, sealed }, answer) {
  const { subtle } = crypto;
  const letters = await subtle.importKey('raw', new TextEncoder().encode(answer), 'PBKDF2', false, ['deriveKey']);
  const key = await subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: rounds },
    letters,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  const opened = await subtle.decrypt({ name: 'AES-GCM', iv: bytes(nonce) }, key, bytes(sealed));
  return JSON.parse(new TextDecoder().decode(opened));
}

function show({ mail, phone }) {
  const letter = $('reached-mail');
  letter.href = `mailto:${mail}`;
  const chat = $('reached-chat');
  chat.href = `https://wa.me/${phone}?text=${encodeURIComponent('Hello Talha, I saw your portfolio.')}`;
  $('reached-address').textContent = mail;
  // +92 314 1234567, as one writes it in Pakistan
  $('reached-number').textContent = `+${phone.slice(0, 2)} ${phone.slice(2, 5)} ${phone.slice(5)}`;
  $('gate').hidden = true;
  $('reached').hidden = false;
  letter.focus();
}

export function openGate() {
  const gate = $('gate');
  const picture = $('gate-picture');
  const answer = $('gate-answer');
  const note = $('gate-note');
  const button = $('gate-open');
  let current = null;

  const another = () => {
    const others = pictures.filter((entry) => entry !== current);
    current = others[Math.floor(Math.random() * others.length)];
    picture.src = current.picture;
    answer.value = '';
    answer.focus();
  };

  gate.addEventListener('submit', async (event) => {
    event.preventDefault();
    const letters = answer.value.toUpperCase().replace(/[^A-Z]/g, '');
    if (letters.length !== length) {
      note.textContent = 'It is five letters.';
      answer.focus();
      return;
    }
    button.disabled = true;
    note.textContent = 'One moment.';
    try {
      show(await unseal(current, letters));
    } catch {
      note.textContent = crypto.subtle ? 'Not quite. Here is another one.' : 'This browser cannot open it. LinkedIn works without a check.';
      another();
    } finally {
      button.disabled = false;
    }
  });
  $('gate-other').addEventListener('click', another);
  $('reach').hidden = true;
  gate.hidden = false;
  // On a phone the words become a sheet over the picture, see phone.css.
  gate.closest('.beat__card').classList.add('beat__card--open');
  another();
}
