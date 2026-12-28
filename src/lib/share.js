// WhatsApp shows *text* in bold; blank lines read better than dashes on a phone
export const formatForWhatsApp = gamesOnly =>
  gamesOnly
    .split('\n')
    .filter(line => line.trim() !== 'Resting Players:')
    .map(line => {
      if (/^Round \d+$/.test(line)) return `*${line}*`;
      if (/^-{50}$/.test(line)) return '';
      return line.replace(/^Resting Players: /, 'Resting: ');
    })
    .join('\n')
    .trim();

export const whatsAppUrl = gamesOnly =>
  `https://wa.me/?text=${encodeURIComponent(formatForWhatsApp(gamesOnly))}`;
