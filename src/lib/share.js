// WhatsApp shows *text* in bold and _text_ in italics; blank lines read better than dashes on a phone
export const formatForWhatsApp = gamesOnly =>
  gamesOnly
    .split('\n')
    .filter(line => line.trim() !== 'Resting Players:')
    .map(line => {
      if (/^Round \d+$/.test(line)) return `*${line}*`;
      if (/^-{50}$/.test(line)) return '';
      return line.replace(/^Resting Players: (.*)$/, '_Resting: $1_');
    })
    .join('\n')
    .trim();

export const whatsAppUrl = gamesOnly =>
  `https://wa.me/?text=${encodeURIComponent(formatForWhatsApp(gamesOnly))}`;
