import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import Toast from './ui/Toast';
import ConfirmDialog from './ui/ConfirmDialog';
import WhatsAppIcon from './ui/WhatsAppIcon';
import { BadmintonManager } from '../lib/scheduler';
import { findDuplicates } from '../lib/players';
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  countCourtsUsed,
  countResting,
  getPresentNames,
  nameKey,
  parseNames,
  toggleAbsent,
} from '../lib/roster';
import { loadState, saveState } from '../lib/storage';
import { whatsAppUrl } from '../lib/share';

const validatePlayers = names => {
  const errors = [];

  if (names.length < MIN_PLAYERS) {
    errors.push(
      `⚠️ Need at least ${MIN_PLAYERS} players here (currently ${names.length})`
    );
  }
  if (names.length > MAX_PLAYERS) {
    errors.push(
      `⚠️ Maximum ${MAX_PLAYERS} players can play (currently ${names.length} ticked)`
    );
  }

  const duplicates = findDuplicates(names.join('\n'));
  if (duplicates.length > 0) {
    const duplicateDetails = duplicates
      .map(([, spellings]) => spellings.join(', '))
      .join(', ');
    errors.push(`🔄 Duplicate names: ${duplicateDetails}`);
  }

  return errors;
};

const BadmintonScheduler = () => {
  const [saved] = useState(loadState);
  const [players, setPlayers] = useState(saved.players); // full club list
  const [absent, setAbsent] = useState(saved.absent);
  const [maxCourts, setMaxCourts] = useState(saved.maxCourts);
  const [maxRounds, setMaxRounds] = useState(saved.maxRounds);
  const [result, setResult] = useState(saved.result);
  const [error, setError] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState('games');
  const scheduleRef = useRef(null);
  const scrollToSchedule = useRef(false);
  // 'here' (attendance) or 'edit' (club list)
  const [playersView, setPlayersView] = useState(
    saved.players.trim() ? 'here' : 'edit'
  );

  const [copyMessage, setCopyMessage] = useState('');
  const [toast, setToast] = useState({ message: '', type: 'info' });
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const gamesOnly = result?.gamesOnly || '';
  const fairnessStats = result?.fairnessStats || null;

  const clubNames = useMemo(() => parseNames(players), [players]);
  const presentNames = useMemo(
    () => getPresentNames(clubNames, absent),
    [clubNames, absent]
  );
  const validationError =
    clubNames.length > 0 ? validatePlayers(presentNames).join('\n') : '';

  // Identifies what a schedule was made from, to spot when it is out of date
  const inputKey = JSON.stringify([
    [...presentNames].sort(),
    maxCourts,
    maxRounds,
  ]);
  const isOutOfDate = Boolean(result) && result.inputKey !== inputKey;
  const courtsUsed = countCourtsUsed(presentNames.length, maxCourts);
  const problem = error || validationError;

  useEffect(() => {
    saveState({ players, absent, maxCourts, maxRounds, result });
  }, [players, absent, maxCourts, maxRounds, result]);

  // The names can fill a phone screen, so bring a new schedule into view
  useEffect(() => {
    if (!scrollToSchedule.current) return;
    scrollToSchedule.current = false;
    scheduleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [result]);

  const printGamesOnly = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      setToast({
        message: 'Popup blocked. Please allow popups or use Copy.',
        type: 'error',
      });
      return;
    }
    printWindow.document.write(`
      <html>
        <head>
          <title>Badminton Games Schedule</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap');
            body {
              font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
              padding: 0;
              margin: 0;
              line-height: 1.3;
              font-size: 11px;
              background: white;
            }
            .page-container {
              padding: 0.8cm;
              max-width: 100%;
            }
            .tournament-header {
              text-align: center;
              margin-bottom: 15px;
              border-bottom: 2px solid #333;
              padding-bottom: 8px;
            }
            .tournament-title {
              font-size: 18px;
              font-weight: 700;
              color: #000;
              margin: 0;
            }
            .tournament-date {
              font-size: 12px;
              color: #666;
              margin: 4px 0 0 0;
            }
            .round {
              margin-bottom: 12px;
              page-break-inside: avoid;
              border: none;
              border-radius: 0;
              padding: 0;
              background: none;
            }
            .round-header {
              font-weight: 700;
              font-size: 14px;
              margin-bottom: 6px;
              color: #000;
              text-align: left;
              background: none;
              padding: 0;
              border-radius: 0;
              border-bottom: 1px solid #333;
              padding-bottom: 2px;
            }
            .resting-section {
              margin-bottom: 8px;
              padding: 0;
              background: none;
              border-left: none;
              border-radius: 0;
            }
            .resting-label {
              font-weight: 600;
              color: #333;
              font-size: 12px;
              text-transform: none;
              letter-spacing: 0;
              display: inline;
              margin-right: 8px;
            }
            .resting-players {
              font-weight: 600;
              color: #000;
              margin-top: 0;
              display: inline;
              font-size: 12px;
            }
            .courts-container {
              display: block;
            }
            .court-game {
              background: none;
              padding: 0;
              border-radius: 0;
              border: none;
              margin-bottom: 4px;
            }
            .court-number {
              font-weight: 600;
              color: #333;
              font-size: 12px;
              text-transform: none;
              letter-spacing: 0;
              margin-bottom: 0;
              display: inline;
              margin-right: 8px;
            }
            .player-names {
              font-weight: 700;
              color: #000;
              font-size: 12px;
              line-height: 1.3;
              display: inline;
            }
            .vs-separator {
              color: #666;
              font-weight: 400;
              margin: 0 4px;
            }
            .team {
              display: inline;
            }
            @media print {
              body {
                padding: 0;
                margin: 0;
                font-size: 14px;
              }
              .page-container {
                padding: 0.5cm;
              }
              @page {
                margin: 0.7cm;
                size: A4 portrait;
              }
              .tournament-header {
                margin-bottom: 12px;
              }
              .round {
                margin-bottom: 10px;
                break-inside: avoid;
              }
              .round-header {
                font-size: 15px;
                margin-bottom: 5px;
                border-bottom: 1px solid #333;
                padding-bottom: 2px;
              }
              .court-game {
                margin-bottom: 3px;
              }
              .player-names, .resting-players {
                font-weight: 700 !important;
                -webkit-print-color-adjust: exact;
                color-adjust: exact;
                font-size: 13px !important;
              }
              .court-number {
                font-size: 13px !important;
              }
              .resting-label {
                font-size: 13px !important;
              }
              .resting-section {
                margin-bottom: 6px;
              }
            }
          </style>
        </head>
        <body>
          <div class="page-container">
            <div class="tournament-header">
              <h1 class="tournament-title">🏸 Badminton Tournament Schedule</h1>
              <p class="tournament-date">Generated on ${new Date().toLocaleDateString(
                'en-GB',
                {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                }
              )}</p>
            </div>
            ${gamesOnly
              .split(/Round \d+/)
              .filter(section => section.trim())
              .map((section, index) => {
                const restingMatch = section.match(/Resting Players: (.*)\n/);
                const restingPlayers = restingMatch ? restingMatch[1] : '';

                const courtMatches =
                  section.match(/Court (\d+): (.*?) vs (.*?)(?=\n|$)/g) || [];

                return `
                <div class="round">
                  <div class="round-header">Round ${index + 1}</div>
                  ${
                    restingPlayers
                      ? `
                    <div class="resting-section">
                      <div class="resting-label">Resting Players</div>
                      <div class="resting-players">${restingPlayers}</div>
                    </div>
                  `
                      : ''
                  }
                  <div class="courts-container">
                    ${courtMatches
                      .map(court => {
                        const courtMatch = court.match(
                          /Court (\d+): (.*?) vs (.*?)$/
                        );
                        if (courtMatch) {
                          const [, courtNum, team1, team2] = courtMatch;
                          return `
                          <div class="court-game">
                            <div class="court-number">Court ${courtNum}</div>
                            <div class="player-names">
                              <span class="team">${team1}</span>
                              <span class="vs-separator">vs</span>
                              <span class="team">${team2}</span>
                            </div>
                          </div>
                        `;
                        }
                        return '';
                      })
                      .join('')}
                  </div>
                </div>
                `;
              })
              .join('')}
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  const handleCopyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(gamesOnly);
      setCopyMessage('Games copied to clipboard!');
      setToast({ message: 'Copied to clipboard', type: 'success' });
      setTimeout(() => setCopyMessage(''), 2000); // Hide message after 2 seconds
    } catch {
      setCopyMessage('Failed to copy');
      setToast({ message: 'Failed to copy', type: 'error' });
      setTimeout(() => setCopyMessage(''), 2000);
    }
  };

  const generateSchedule = async () => {
    setIsGenerating(true);
    setError('');

    try {
      const validationErrors = validatePlayers(presentNames);
      if (validationErrors.length > 0) {
        setError(validationErrors.join('\n'));
        return;
      }

      // Let the spinner paint before the scheduler blocks the page
      await new Promise(resolve => setTimeout(resolve, 500));

      const manager = new BadmintonManager(maxCourts, maxRounds);
      manager.loadPlayers(presentNames.join('\n'), findDuplicates);
      manager.generateSchedule();

      setResult({
        gamesOnly: manager.gamesOnlySchedule,
        fairnessStats: manager.calculateFairnessStats(),
        inputKey,
      });
      setActiveTab('games');
      scrollToSchedule.current = true;
    } catch (error) {
      setError(`❌ ${error.message}`);
      setResult(null);
    } finally {
      setIsGenerating(false);
    }
  };

  // Clear players functionality
  const clearPlayers = useCallback(() => {
    setConfirmClearOpen(true);
  }, []);

  const onConfirmClear = useCallback(() => {
    setConfirmClearOpen(false);
    setPlayers('');
    setAbsent([]);
    setResult(null);
    setPlayersView('edit');
    setError('');
    setToast({ message: 'Players cleared', type: 'success' });
  }, []);

  // Back up players, overwriting a chosen file when supported (File System Access API), otherwise download
  const [fileHandle, setFileHandle] = useState(null);
  const savePlayers = useCallback(async () => {
    const text = players.trim();
    if (!text) {
      setToast({ message: 'No players to back up', type: 'error' });
      return;
    }
    // Progressive enhancement: try File System Access API (Chromium/Edge)
    if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
      try {
        let handle = fileHandle;
        if (!handle) {
          handle = await window.showSaveFilePicker({
            suggestedName: 'player_list.txt',
            types: [
              {
                description: 'Text Files',
                accept: { 'text/plain': ['.txt'] },
              },
            ],
            excludeAcceptAllOption: false,
          });
          setFileHandle(handle);
        }

        // Ensure we have permission
        if (handle.queryPermission) {
          const status = await handle.queryPermission({ mode: 'readwrite' });
          if (status !== 'granted' && handle.requestPermission) {
            const req = await handle.requestPermission({ mode: 'readwrite' });
            if (req !== 'granted') {
              setToast({
                message: 'Permission denied to write file',
                type: 'error',
              });
              return;
            }
          }
        }

        const writable = await handle.createWritable();
        await writable.write(text);
        await writable.close();
        setToast({ message: 'Saved to file', type: 'success' });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') {
          // user canceled save dialog
          return;
        }
        // Fallthrough to download if FS API fails
      }
    }

    // Fallback: download (will append (1) if file exists)
    try {
      const blob = new Blob([text], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'player_list.txt';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setToast({ message: 'Downloaded player_list.txt', type: 'success' });
    } catch (error) {
      setToast({
        message: 'Failed to download: ' + error.message,
        type: 'error',
      });
    }
  }, [players, fileHandle]);

  // Restore players from a backup - Mobile compatible
  const importPlayers = useCallback(event => {
    const file = event.target.files[0];
    if (file) {
      // More lenient file type checking for mobile
      const isTextFile =
        file.type === 'text/plain' ||
        file.name.endsWith('.txt') ||
        file.type === '' || // Some mobile browsers don't set type
        file.type === 'application/octet-stream'; // Some mobile browsers use this for .txt

      if (!isTextFile) {
        setToast({ message: 'Please select a .txt file', type: 'error' });
        event.target.value = '';
        return;
      }

      try {
        const reader = new FileReader();
        reader.onload = e => {
          const content = e.target.result;
          if (typeof content === 'string') {
            setPlayers(content);
            setError('');
            setPlayersView('here');
            // A later backup must not overwrite the previously saved file
            setFileHandle(null);
            setToast({
              message: 'List restored',
              type: 'success',
            });
          } else {
            setToast({ message: 'Invalid file content', type: 'error' });
          }
          event.target.value = ''; // Reset file input
        };
        reader.onerror = () => {
          setToast({ message: 'Error reading file', type: 'error' });
          event.target.value = '';
        };
        reader.readAsText(file);
      } catch (error) {
        setToast({
          message: 'Restore failed: ' + error.message,
          type: 'error',
        });
        event.target.value = '';
      }
    }
  }, []);
  const handlePlayersChange = e => {
    setPlayers(e.target.value);
    setError('');
  };
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-1 sm:p-4">
      {/* Players */}
      <div className="rounded bg-white p-2 shadow-sm sm:p-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-gray-900 sm:text-base sm:font-semibold">
            👥{' '}
            {clubNames.length > 0 ? (
              <>
                {presentNames.length} of {clubNames.length} here
                <span className="font-medium text-gray-600">
                  {' · '}
                  {countResting(presentNames.length, maxCourts)} resting
                </span>
              </>
            ) : (
              'Players'
            )}
          </h3>
        </div>

        <div className="mb-2 mt-2 flex border-b border-gray-200">
          {[
            ['here', "✅ Who's here"],
            ['edit', '✏️ Edit list'],
          ].map(([view, label]) => (
            <button
              key={view}
              type="button"
              aria-pressed={playersView === view}
              onClick={() => setPlayersView(view)}
              className={`flex-1 px-2 py-2 text-lg font-medium sm:text-base ${
                playersView === view
                  ? 'border-b-2 border-blue-500 text-blue-600'
                  : 'text-gray-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {playersView === 'edit' ? (
          <>
            <div className="mb-2 flex justify-end space-x-3">
              <button
                onClick={clearPlayers}
                className="rounded-lg border-2 border-red-200 bg-red-50 px-3 py-2 text-base font-bold text-red-700 shadow-sm hover:border-red-300 hover:bg-red-100"
              >
                Clear
              </button>
              <button
                onClick={savePlayers}
                className="rounded-lg border-2 border-blue-200 bg-blue-50 px-3 py-2 text-base font-bold text-blue-700 shadow-sm hover:border-blue-300 hover:bg-blue-100"
              >
                Back up list
              </button>
              <label className="cursor-pointer rounded-lg border-2 border-green-200 bg-green-50 px-3 py-2 text-base font-bold text-green-700 shadow-sm hover:border-green-300 hover:bg-green-100">
                Restore list
                <input
                  id="file-import"
                  type="file"
                  accept=".txt,text/plain,*"
                  onChange={importPlayers}
                  className="hidden"
                  multiple={false}
                />
              </label>
            </div>
            <textarea
              // Grows with the list, up to a point, so Generate stays close by
              rows={Math.min(Math.max(players.split('\n').length + 1, 4), 10)}
              aria-label="Club players, one per line"
              className="w-full resize-none rounded border border-gray-300 px-4 py-4 text-xl leading-snug sm:px-3 sm:py-3 sm:text-sm"
              value={players}
              onChange={handlePlayersChange}
              placeholder="Enter player names, one per line..."
              style={{
                fontSize: '24px',
                lineHeight: '1.3',
              }}
            />
            <p className="mt-1 text-base text-gray-600 sm:text-sm">
              💡 Edits save automatically on this device.
            </p>
          </>
        ) : clubNames.length === 0 ? (
          <p className="py-8 text-center text-lg text-gray-500 sm:text-base">
            Add your club's players in Edit list first.
          </p>
        ) : (
          <>
            <div className="mb-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAbsent([])}
                className="rounded-lg border-2 border-gray-300 bg-white px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50"
              >
                Tick all
              </button>
              <button
                type="button"
                onClick={() => setAbsent(clubNames.map(nameKey))}
                className="rounded-lg border-2 border-gray-300 bg-white px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50"
              >
                Untick all
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {clubNames.map((name, index) => {
                const isHere = !absent.includes(nameKey(name));
                return (
                  <label
                    key={`${index}-${name}`}
                    className={`min-w-0 cursor-pointer select-none break-words rounded-full border-2 py-2 pl-2 pr-4 text-base font-semibold focus-within:ring-2 focus-within:ring-blue-500 ${
                      isHere
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-gray-300 bg-white text-gray-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={isHere}
                      onChange={() =>
                        setAbsent(prev => toggleAbsent(prev, name))
                      }
                    />
                    {/* Keeps its space when hidden so names don't move as you tap */}
                    <span
                      aria-hidden="true"
                      className={isHere ? '' : 'invisible'}
                    >
                      ✓{' '}
                    </span>
                    {name}
                  </label>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Ultra-Compact Settings */}
      <div className="mt-4 rounded-lg border-2 border-gray-200 bg-white p-3 shadow-lg sm:mt-5 sm:p-4">
        <div>
          <div className="flex space-x-4">
            <div>
              <label className="mb-2 block text-lg font-bold text-gray-800 sm:text-base sm:font-medium sm:text-gray-700">
                Courts
              </label>
              <select
                className="w-24 rounded-lg border-2 border-gray-300 px-4 py-3 text-lg font-semibold shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200 sm:w-16 sm:px-2 sm:py-2 sm:text-base sm:font-normal"
                value={maxCourts}
                onChange={e => setMaxCourts(parseInt(e.target.value))}
              >
                {[1, 2, 3, 4, 5, 6].map(num => (
                  <option key={num} value={num}>
                    {num}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-lg font-bold text-gray-800 sm:text-base sm:font-medium sm:text-gray-700">
                Rounds
              </label>
              <select
                className="w-24 rounded-lg border-2 border-gray-300 px-4 py-3 text-lg font-semibold shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200 sm:w-16 sm:px-2 sm:py-2 sm:text-base sm:font-normal"
                value={maxRounds}
                onChange={e => setMaxRounds(parseInt(e.target.value))}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(num => (
                  <option key={num} value={num}>
                    {num}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* On phones, stays at the bottom of the screen until scrolled past */}
      <div className="sticky bottom-2 z-10 mt-4 sm:static sm:mt-6">
        {problem && (
          <div className="mb-2 rounded border border-red-200 bg-red-50 p-2">
            <div className="text-lg text-red-700 sm:text-base">
              <pre className="whitespace-pre-wrap">{problem}</pre>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={generateSchedule}
          disabled={isGenerating || validationError.length > 0}
          className="flex w-full items-center justify-center space-x-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4 text-lg font-bold text-white shadow-lg disabled:from-gray-400 disabled:to-gray-500 sm:py-4 sm:text-base"
        >
          {isGenerating ? (
            <>
              <div className="h-5 w-5 animate-spin rounded-full border-b-2 border-white"></div>
              <span className="text-lg sm:text-base">Generating...</span>
            </>
          ) : (
            <span className="text-lg">⚡ Generate Schedule</span>
          )}
        </button>
      </div>

      {/* Compact Schedule Display */}
      {gamesOnly && (
        <div ref={scheduleRef} className="mt-2 rounded bg-white shadow-sm">
          {/* Minimal Tabs */}
          <div className="border-b border-gray-200">
            <div className="flex">
              <button
                onClick={() => setActiveTab('games')}
                className={`flex-1 px-2 py-2 text-lg font-medium sm:text-base ${
                  activeTab === 'games'
                    ? 'border-b-2 border-blue-500 text-blue-600'
                    : 'text-gray-500'
                }`}
              >
                🏸 Games
              </button>
              <button
                onClick={() => setActiveTab('statistics')}
                className={`flex-1 px-2 py-2 text-lg font-medium sm:text-base ${
                  activeTab === 'statistics'
                    ? 'border-b-2 border-blue-500 text-blue-600'
                    : 'text-gray-500'
                }`}
              >
                📊 Statistics
              </button>
            </div>
          </div>

          <div className="p-2 sm:p-3">
            {isOutOfDate && (
              <div className="mb-3 rounded border border-yellow-300 bg-yellow-50 p-2 text-base text-yellow-800">
                <div className="flex items-center justify-between gap-2">
                  <span role="status" className="font-semibold">
                    Schedule out of date
                  </span>
                  <button
                    type="button"
                    onClick={generateSchedule}
                    disabled={isGenerating || validationError.length > 0}
                    className="rounded-lg bg-blue-600 px-4 py-2 font-bold text-white shadow-sm hover:bg-blue-700 disabled:bg-gray-400"
                  >
                    {isGenerating ? 'Generating...' : 'Regenerate'}
                  </button>
                </div>
                {problem && (
                  <p className="mt-2 whitespace-pre-wrap text-red-700">
                    {problem}
                  </p>
                )}
              </div>
            )}
            {activeTab === 'games' && gamesOnly && (
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xl font-bold text-gray-900 sm:text-lg sm:font-semibold">
                    Tournament Schedule
                    {!isOutOfDate && courtsUsed < maxCourts && (
                      <span className="block text-base font-medium text-gray-600">
                        {courtsUsed} of {maxCourts} courts used (
                        {presentNames.length} players)
                      </span>
                    )}
                  </h3>
                  <div className="mb-4 flex flex-wrap gap-3">
                    <div className="relative">
                      <button
                        onClick={handleCopyToClipboard}
                        disabled={isOutOfDate}
                        className="flex items-center space-x-2 rounded-lg border-2 border-gray-300 bg-gray-50 px-5 py-3 text-lg font-bold text-gray-700 shadow-sm hover:border-gray-400 hover:bg-gray-100 disabled:pointer-events-none disabled:opacity-40 sm:px-3 sm:py-2 sm:text-base sm:font-medium"
                      >
                        <span>📋</span>
                        <span>Copy</span>
                      </button>
                      {copyMessage && (
                        <div className="absolute left-0 top-12 z-10 rounded-lg bg-green-600 px-3 py-2 text-lg text-white shadow-lg sm:text-base">
                          {copyMessage}
                        </div>
                      )}
                    </div>
                    <a
                      // A link without an href can't be opened or focused
                      href={isOutOfDate ? undefined : whatsAppUrl(gamesOnly)}
                      role="link"
                      aria-disabled={isOutOfDate}
                      aria-label="Share on WhatsApp"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center rounded-lg border-2 border-green-700 bg-green-700 px-5 py-3 text-lg font-bold text-white shadow-sm hover:bg-green-800 aria-disabled:pointer-events-none aria-disabled:opacity-40 sm:space-x-2 sm:px-3 sm:py-2 sm:text-base sm:font-medium"
                    >
                      <WhatsAppIcon className="h-7 w-7 sm:h-5 sm:w-5" />
                      <span className="hidden sm:inline">WhatsApp</span>
                    </a>
                    <button
                      onClick={printGamesOnly}
                      disabled={isOutOfDate}
                      aria-label="Print"
                      className="flex items-center rounded-lg border-2 border-blue-300 bg-blue-600 px-5 py-3 text-lg font-bold text-white shadow-sm hover:border-blue-400 hover:bg-blue-700 disabled:pointer-events-none disabled:opacity-40 sm:space-x-2 sm:px-3 sm:py-2 sm:text-base sm:font-medium"
                    >
                      <span>🖨️</span>
                      <span className="hidden sm:inline">Print</span>
                    </button>
                  </div>
                </div>
                <div className="rounded border bg-gray-50 p-3">
                  <pre
                    className="overflow-auto text-lg leading-snug sm:max-h-60 sm:text-xs sm:leading-normal"
                    style={{
                      minHeight: '380px',
                      fontSize: '18px',
                      lineHeight: '1.3',
                    }}
                  >
                    {gamesOnly}
                  </pre>
                </div>
              </div>
            )}

            {activeTab === 'statistics' && (
              <div>
                <h3 className="mb-3 text-lg font-bold text-gray-900 sm:text-base sm:font-semibold">
                  Pairing Balance
                </h3>

                {fairnessStats &&
                  fairnessStats.partnerships &&
                  fairnessStats.oppositions && (
                    <div className="space-y-4">
                      {/* Summary Card */}
                      <div className="rounded-lg border-2 border-gray-200 bg-gradient-to-br from-gray-50 to-slate-50 p-5">
                        {/* 2 Key Metrics */}
                        <div className="grid grid-cols-2 gap-4 sm:gap-3">
                          {/* Partners */}
                          <div className="rounded-lg bg-white p-4 text-center shadow-sm">
                            <div className="mb-2 text-4xl">
                              {fairnessStats.partnerships.repeated === 0
                                ? '✅'
                                : '⚠️'}
                            </div>
                            <div className="text-lg font-bold text-gray-800 sm:text-base">
                              Partners
                            </div>
                            <div className="mt-1 text-sm text-gray-600">
                              {fairnessStats.partnerships.repeated === 0
                                ? 'Everyone different!'
                                : `${fairnessStats.partnerships.repeated} repeated`}
                            </div>
                          </div>

                          {/* Opponents */}
                          <div className="rounded-lg bg-white p-4 text-center shadow-sm">
                            <div className="mb-2 text-4xl">
                              {fairnessStats.oppositions.maxRepeats <= 2
                                ? '✅'
                                : fairnessStats.oppositions.maxRepeats <= 3
                                  ? '✓'
                                  : '⚠️'}
                            </div>
                            <div className="text-lg font-bold text-gray-800 sm:text-base">
                              Opponents
                            </div>
                            <div className="mt-1 text-sm text-gray-600">
                              Max {fairnessStats.oppositions.maxRepeats}× same
                              person
                            </div>
                          </div>
                        </div>

                        {/* Consolidated Opposition Breakdown - Plain English */}
                        {(() => {
                          // Calculate how many pairs faced each other 1×, 2×, 3× etc.
                          const allPairs =
                            fairnessStats.oppositions.allPairs || [];
                          const counts = {};
                          allPairs.forEach(pair => {
                            counts[pair.count] = (counts[pair.count] || 0) + 1;
                          });

                          // Build readable breakdown parts
                          const parts = [];
                          const sortedKeys = Object.keys(counts)
                            .map(Number)
                            .sort((a, b) => a - b);

                          for (const times of sortedKeys) {
                            const numPairs = counts[times];
                            const timesWord =
                              times === 1
                                ? 'once'
                                : times === 2
                                  ? 'twice'
                                  : `${times} times`;
                            parts.push({ numPairs, timesWord, times });
                          }

                          if (parts.length === 0) return null;

                          return (
                            <div className="mt-4 rounded-lg bg-white p-3 shadow-sm">
                              <div className="mb-2 text-center text-sm font-semibold text-gray-700">
                                Opponent Matchups
                              </div>
                              <div className="text-center text-sm text-gray-600">
                                {parts.map((part, idx) => (
                                  <span key={part.times}>
                                    <span
                                      className={`font-semibold ${
                                        part.times === 1
                                          ? 'text-green-600'
                                          : part.times === 2
                                            ? 'text-yellow-600'
                                            : 'text-orange-600'
                                      }`}
                                    >
                                      {part.numPairs} pairs
                                    </span>
                                    {' met '}
                                    <span className="font-medium">
                                      {part.timesWord}
                                    </span>
                                    {idx < parts.length - 1 ? ' • ' : ''}
                                  </span>
                                ))}
                              </div>
                            </div>
                          );
                        })()}

                        {/* Simple Explanation */}
                        <div className="mt-4 rounded-lg bg-green-100 p-3 text-center text-sm text-green-800">
                          {fairnessStats.partnerships.repeated === 0 ? (
                            <strong>
                              ✓ You never have the same partner twice!
                            </strong>
                          ) : (
                            <strong>
                              Some partner repeats due to player numbers
                            </strong>
                          )}
                          <br />
                          <span className="text-xs text-green-600">
                            Opponent repeats are minimised — some are
                            unavoidable with {fairnessStats.playerStats.length}{' '}
                            players.
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
              </div>
            )}
          </div>
        </div>
      )}
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'info' })}
      />
      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear players"
        message="This removes your whole club list and the current schedule from this device. It cannot be undone."
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={onConfirmClear}
      />
    </div>
  );
};

export default BadmintonScheduler;
