import {
  JikanAnime,
  QuizQuestion,
  AnimeCharacter,
  AnimeStaff,
} from '../types';
import {
  getTopAnime,
  getAnimeDetails,
  getAnimeCharactersAndStaff,
} from './jikanApi';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildOptions(
  correct: string,
  distractors: string[],
  fallbackPool: string[]
): { options: string[]; correctIndex: number } | null {
  const cleanCorrect = correct.trim();
  if (!cleanCorrect) return null;

  const uniqueWrong: string[] = [];
  const seen = new Set<string>([cleanCorrect.toLowerCase()]);

  for (const d of shuffle([...distractors, ...fallbackPool])) {
    const clean = d.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueWrong.push(clean);
    if (uniqueWrong.length === 3) break;
  }

  if (uniqueWrong.length < 3) return null;

  const options = shuffle([cleanCorrect, ...uniqueWrong]);
  const correctIndex = options.findIndex((o) => o === cleanCorrect);
  return { options, correctIndex };
}

const FALLBACK_STUDIOS = [
  'MAPPA',
  'ufotable',
  'Kyoto Animation',
  'Wit Studio',
  'Bones',
  'Madhouse',
  'CloverWorks',
  'A-1 Pictures',
  'Production I.G',
  'Studio Trigger',
  'CoMix Wave Films',
  'Shaft',
  'Sunrise',
  'Toei Animation',
  'Studio Pierrot',
];

const FALLBACK_GENRES = [
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Fantasy',
  'Horror',
  'Mecha',
  'Music',
  'Mystery',
  'Psychological',
  'Romance',
  'Sci-Fi',
  'Slice of Life',
  'Sports',
  'Supernatural',
  'Thriller',
];

const FALLBACK_SEIYUU = [
  'Yuki Kaji',
  'Kana Hanazawa',
  'Hiroshi Kamiya',
  'Aoi Yuki',
  'Kenjiro Tsuda',
  'Saori Hayami',
  'Natsuki Hanae',
  'Mamoru Miyano',
  'Rie Takahashi',
  'Tomokazu Sugita',
  'Daisuke Ono',
  'Maaya Uchida',
  'Yuichi Nakamura',
  'Inori Minase',
  'Takahiro Sakurai',
];

const FALLBACK_CHARACTERS = [
  'Eren Yeager',
  'Levi Ackerman',
  'Naruto Uzumaki',
  'Monkey D. Luffy',
  'Frieren',
  'Tanjiro Kamado',
  'Satoru Gojo',
  'Edward Elric',
  'Light Yagami',
  'Violet Evergarden',
  'Spike Spiegel',
  'Killua Zoldyck',
];

const FALLBACK_FORMATS = ['TV', 'Movie', 'OVA', 'ONA', 'Special'];

function seasonToIndonesian(season?: string | null): string {
  switch ((season || '').toLowerCase()) {
    case 'spring':
      return 'Semi (Spring)';
    case 'summer':
      return 'Panas (Summer)';
    case 'fall':
      return 'Gugur (Fall)';
    case 'winter':
      return 'Dingin (Winter)';
    default:
      return season || '';
  }
}

function makeStudioQuestion(anime: JikanAnime, studioPool: string[]): QuizQuestion | null {
  const studio = anime.studios?.[0]?.name?.trim();
  if (!studio) return null;
  const built = buildOptions(studio, studioPool, FALLBACK_STUDIOS);
  if (!built) return null;
  return {
    question: `Studio animasi mana yang memproduksi anime "${anime.title}"?`,
    options: built.options,
    correctIndex: built.correctIndex,
    explanation: `Anime "${anime.title}" diproduksi oleh studio ${studio}.`,
    difficulty: 'Sedang',
  };
}

function makeYearQuestion(anime: JikanAnime): QuizQuestion | null {
  const year = anime.year;
  if (!year || year < 1960 || year > 2030) return null;
  const offsets = shuffle([-3, -2, -1, 1, 2, 3, -4, 4])
    .map((o) => year + o)
    .filter((y) => y >= 1970 && y <= new Date().getFullYear() + 2)
    .map(String);
  const built = buildOptions(String(year), offsets, ['2015', '2018', '2020', '2022', '2024']);
  if (!built) return null;
  return {
    question: `Pada tahun berapa anime "${anime.title}" mulai tayang atau dirilis?`,
    options: built.options,
    correctIndex: built.correctIndex,
    explanation: `Menurut database anime, "${anime.title}" dirilis pada tahun ${year}.`,
    difficulty: 'Sulit',
  };
}

function makeEpisodeQuestion(anime: JikanAnime): QuizQuestion | null {
  const eps = anime.episodes;
  if (!eps || eps <= 0) return null;
  if (eps === 1 && anime.type?.toUpperCase() === 'MOVIE') {
    return {
      question: `Apa format rilis utama dari "${anime.title}"?`,
      ...(() => {
        const built = buildOptions('Movie', ['TV', 'OVA', 'ONA'], FALLBACK_FORMATS)!;
        return built;
      })(),
      explanation: `"${anime.title}" dirilis dalam format film layar lebar (Movie).`,
      difficulty: 'Mudah',
    };
  }
  const candidates = shuffle([
    Math.max(1, eps - 12),
    Math.max(1, eps - 6),
    Math.max(1, eps - 2),
    eps + 2,
    eps + 6,
    eps + 12,
    eps + 13,
    Math.max(1, Math.round(eps * 0.5)),
    eps * 2,
  ])
    .filter((n) => n !== eps && n > 0)
    .map((n) => `${n} episode`);

  const built = buildOptions(`${eps} episode`, candidates, ['12 episode', '24 episode', '13 episode', '26 episode']);
  if (!built) return null;
  return {
    question: `Berapa total episode yang tercatat untuk "${anime.title}"?`,
    options: built.options,
    correctIndex: built.correctIndex,
    explanation: `"${anime.title}" memiliki total ${eps} episode yang tercatat.`,
    difficulty: 'Sedang',
  };
}

function makeGenreQuestion(anime: JikanAnime): QuizQuestion | null {
  const genres = (anime.genres || [])
    .map((g) => g.name.trim())
    .filter((g) => g && !['ecchi', 'erotica', 'hentai'].includes(g.toLowerCase()));
  if (genres.length === 0) return null;
  const genreSet = new Set(genres.map((g) => g.toLowerCase()));
  const correct = genres[0];
  const wrongPool = FALLBACK_GENRES.filter((g) => !genreSet.has(g.toLowerCase()));
  const built = buildOptions(correct, wrongPool, FALLBACK_GENRES);
  if (!built) return null;
  return {
    question: `Manakah di bawah ini yang termasuk genre resmi dari anime "${anime.title}"?`,
    options: built.options,
    correctIndex: built.correctIndex,
    explanation: `"${anime.title}" memiliki genre: ${genres.slice(0, 4).join(', ')}.`,
    difficulty: 'Mudah',
  };
}

function makeFormatQuestion(anime: JikanAnime): QuizQuestion | null {
  const type = anime.type?.trim();
  if (!type) return null;
  const built = buildOptions(type, FALLBACK_FORMATS, ['TV', 'Movie', 'OVA', 'ONA']);
  if (!built) return null;
  return {
    question: `Termasuk format rilis apakah anime "${anime.title}"?`,
    options: built.options,
    correctIndex: built.correctIndex,
    explanation: `Format rilis resmi "${anime.title}" adalah ${type}.`,
    difficulty: 'Mudah',
  };
}

function makeScoreComparisonQuestion(a: JikanAnime, others: JikanAnime[]): QuizQuestion | null {
  if (typeof a.score !== 'number' || a.score <= 0) return null;
  const pool = others.filter(
    (o) => o.mal_id !== a.mal_id && typeof o.score === 'number' && o.score > 0
  );
  if (pool.length < 3) return null;
  const candidates = shuffle([a, ...shuffle(pool).slice(0, 3)]);
  const sorted = [...candidates].sort((x, y) => (y.score || 0) - (x.score || 0));
  if (!sorted[0].score || sorted[0].score === sorted[1].score) return null;
  const winner = sorted[0];
  const correctIndex = candidates.findIndex((c) => c.mal_id === winner.mal_id);
  return {
    question: 'Di antara pilihan berikut, anime manakah yang memiliki rating skor tertinggi?',
    options: candidates.map((c) => c.title),
    correctIndex,
    explanation: `"${winner.title}" unggul dengan rating ${winner.score?.toFixed(2)} di antara keempat judul tersebut.`,
    difficulty: 'Sulit',
  };
}

function makeSeasonQuestion(anime: JikanAnime): QuizQuestion | null {
  const seasonLabel = seasonToIndonesian(anime.season);
  if (!seasonLabel) return null;
  const allSeasons = ['Semi (Spring)', 'Panas (Summer)', 'Gugur (Fall)', 'Dingin (Winter)'];
  const built = buildOptions(seasonLabel, allSeasons, allSeasons);
  if (!built) return null;
  return {
    question: `Pada musim apakah anime "${anime.title}" pertama kali tayang?`,
    options: built.options,
    correctIndex: built.correctIndex,
    explanation: `"${anime.title}" dijadwalkan atau mulai tayang pada musim ${seasonLabel}${anime.year ? ` ${anime.year}` : ''}.`,
    difficulty: 'Sulit',
  };
}

function makeCharacterSeiyuuQuestion(
  animeTitle: string,
  char: AnimeCharacter,
  allChars: AnimeCharacter[]
): QuizQuestion | null {
  const vaName = char.voiceActor?.name?.trim();
  if (!vaName) return null;
  const otherVAs = allChars
    .filter((c) => c.id !== char.id && c.voiceActor?.name)
    .map((c) => c.voiceActor!.name);
  const built = buildOptions(vaName, otherVAs, FALLBACK_SEIYUU);
  if (!built) return null;
  return {
    question: `Siapa seiyuu (pengisi suara Jepang) untuk karakter "${char.name}" dalam "${animeTitle}"?`,
    options: built.options,
    correctIndex: built.correctIndex,
    explanation: `Karakter ${char.name} di "${animeTitle}" disuarakan oleh ${vaName}.`,
    difficulty: 'Sulit',
  };
}

function makeCharacterBelongsQuestion(
  animeTitle: string,
  char: AnimeCharacter,
  otherNames: string[]
): QuizQuestion | null {
  const built = buildOptions(char.name, otherNames, FALLBACK_CHARACTERS);
  if (!built) return null;
  const roleLabel = char.role.toUpperCase() === 'MAIN' ? 'karakter utama' : 'karakter';
  return {
    question: `Manakah di bawah ini yang merupakan ${roleLabel} dalam anime "${animeTitle}"?`,
    options: built.options,
    correctIndex: built.correctIndex,
    explanation: `${char.name} tampil sebagai salah satu ${roleLabel} di "${animeTitle}".`,
    difficulty: char.role.toUpperCase() === 'MAIN' ? 'Mudah' : 'Sedang',
  };
}

function makeStaffQuestion(
  animeTitle: string,
  person: AnimeStaff,
  otherStaffNames: string[]
): QuizQuestion | null {
  const role = person.role?.trim();
  if (!role || role.length > 60) return null;
  const built = buildOptions(person.name, otherStaffNames, [
    'Tetsuro Araki',
    'Makoto Shinkai',
    'Hayao Miyazaki',
    'Hiroyuki Sawano',
    'Keiichiro Saito',
    'Haruo Sotozaki',
    'Sunghoo Park',
    'Naoko Yamada',
    'Shinichiro Watanabe',
  ]);
  if (!built) return null;
  return {
    question: `Siapa staf produksi yang berperan sebagai "${role}" pada anime "${animeTitle}"?`,
    options: built.options,
    correctIndex: built.correctIndex,
    explanation: `${person.name} tercatat sebagai ${role} dalam tim produksi "${animeTitle}".`,
    difficulty: 'Sulit',
  };
}

/**
 * Generates live global anime trivia questions directly from AniList/Jikan metadata.
 */
export async function generateLiveGlobalTrivia(count: number): Promise<QuizQuestion[]> {
  const [popular, topRated] = await Promise.all([
    getTopAnime('bypopularity', 24).catch(() => []),
    getTopAnime('favorite', 24).catch(() => []),
  ]);

  const map = new Map<number, JikanAnime>();
  for (const item of [...popular, ...topRated]) {
    if (item.mal_id && item.title) map.set(item.mal_id, item);
  }
  const pool = shuffle(Array.from(map.values()));
  if (pool.length === 0) {
    throw new Error('Tidak dapat memuat data anime dari database saat ini.');
  }

  const studioPool = Array.from(
    new Set(pool.flatMap((a) => (a.studios || []).map((s) => s.name)).filter(Boolean))
  );

  const questions: QuizQuestion[] = [];
  const usedQuestions = new Set<string>();

  const pushUnique = (q: QuizQuestion | null) => {
    if (!q) return;
    if (usedQuestions.has(q.question)) return;
    usedQuestions.add(q.question);
    questions.push(q);
  };

  for (let i = 0; i < pool.length && questions.length < count; i++) {
    const anime = pool[i];
    const builders = shuffle([
      () => makeStudioQuestion(anime, studioPool),
      () => makeYearQuestion(anime),
      () => makeEpisodeQuestion(anime),
      () => makeGenreQuestion(anime),
      () => makeSeasonQuestion(anime),
      () => makeScoreComparisonQuestion(anime, pool),
    ]);

    for (const build of builders) {
      const candidate = build();
      if (candidate) {
        pushUnique(candidate);
        break;
      }
    }
  }

  // Fill any remaining slots with extra builders
  if (questions.length < count) {
    for (const anime of pool) {
      if (questions.length >= count) break;
      pushUnique(makeFormatQuestion(anime));
      if (questions.length >= count) break;
      pushUnique(makeGenreQuestion(anime));
      if (questions.length >= count) break;
      pushUnique(makeYearQuestion(anime));
    }
  }

  // Enrich with one or two live character questions if still short
  if (questions.length < count) {
    const sample = pool.slice(0, 3);
    for (const anime of sample) {
      if (questions.length >= count) break;
      const { characters } = await getAnimeCharactersAndStaff(anime.mal_id).catch(() => ({
        characters: [],
        staff: [],
      }));
      const mainChar = characters.find((c) => c.role.toUpperCase() === 'MAIN') || characters[0];
      if (mainChar) {
        pushUnique(makeCharacterBelongsQuestion(anime.title, mainChar, FALLBACK_CHARACTERS));
      }
    }
  }

  return shuffle(questions).slice(0, count);
}

/**
 * Generates live anime-specific trivia questions using AniList/Jikan details,
 * characters, seiyuu, and staff metadata.
 */
export async function generateLiveAnimeTrivia(
  target: {
    mal_id: number;
    title: string;
    synopsis?: string;
    genres?: string[];
  },
  count: number
): Promise<QuizQuestion[]> {
  const [details, charStaff, extraAnime] = await Promise.all([
    getAnimeDetails(target.mal_id).catch(() => null),
    getAnimeCharactersAndStaff(target.mal_id).catch(() => ({ characters: [], staff: [] })),
    getTopAnime('bypopularity', 18).catch(() => []),
  ]);

  const anime: JikanAnime = details || {
    mal_id: target.mal_id,
    url: '',
    images: { jpg: { image_url: '', small_image_url: '', large_image_url: '' } },
    title: target.title,
    synopsis: target.synopsis || null,
    genres: (target.genres || []).map((name, i) => ({ mal_id: i + 1, type: 'anime', name })),
  };

  const questions: QuizQuestion[] = [];
  const usedQuestions = new Set<string>();
  const pushUnique = (q: QuizQuestion | null) => {
    if (!q) return;
    if (usedQuestions.has(q.question)) return;
    usedQuestions.add(q.question);
    questions.push(q);
  };

  const studioPool = Array.from(
    new Set(extraAnime.flatMap((a) => (a.studios || []).map((s) => s.name)).filter(Boolean))
  );

  // Core metadata questions
  pushUnique(makeStudioQuestion(anime, studioPool));
  pushUnique(makeYearQuestion(anime));
  pushUnique(makeSeasonQuestion(anime));
  pushUnique(makeEpisodeQuestion(anime));
  pushUnique(makeGenreQuestion(anime));
  pushUnique(makeFormatQuestion(anime));

  // Character & seiyuu questions
  const chars = shuffle(charStaff.characters);
  const charNameSet = new Set(charStaff.characters.map((c) => c.name.toLowerCase()));
  const distractorChars = FALLBACK_CHARACTERS.filter((n) => !charNameSet.has(n.toLowerCase()));

  for (const ch of chars.slice(0, 4)) {
    if (questions.length >= count) break;
    pushUnique(makeCharacterBelongsQuestion(anime.title, ch, distractorChars));
  }

  for (const ch of chars.filter((c) => c.voiceActor?.name).slice(0, 4)) {
    if (questions.length >= count) break;
    pushUnique(makeCharacterSeiyuuQuestion(anime.title, ch, charStaff.characters));
  }

  // Staff questions
  const staffList = shuffle(charStaff.staff);
  for (const person of staffList.slice(0, 3)) {
    if (questions.length >= count) break;
    const otherNames = staffList.filter((s) => s.id !== person.id).map((s) => s.name);
    pushUnique(makeStaffQuestion(anime.title, person, otherNames));
  }

  // Score tier question if available
  if (questions.length < count && typeof anime.score === 'number' && anime.score > 0) {
    const scoreStr = anime.score.toFixed(1);
    const wrongs = shuffle([
      Math.max(4.5, anime.score - 1.4).toFixed(1),
      Math.max(4.5, anime.score - 0.8).toFixed(1),
      Math.min(9.8, anime.score + 0.7).toFixed(1),
      Math.min(9.8, anime.score + 1.3).toFixed(1),
    ]);
    const built = buildOptions(`${scoreStr} / 10`, wrongs.map((w) => `${w} / 10`), ['6.5 / 10', '7.2 / 10', '8.8 / 10']);
    if (built) {
      pushUnique({
        question: `Kisaran skor rata-rata berapakah yang diperoleh "${anime.title}" di database anime?`,
        options: built.options,
        correctIndex: built.correctIndex,
        explanation: `"${anime.title}" tercatat dengan rata-rata skor sekitar ${anime.score.toFixed(2)} / 10.`,
        difficulty: 'Sulit',
      });
    }
  }

  // If the selected anime is very new/upcoming and has fewer facts, top up from global metadata
  if (questions.length < count) {
    const remaining = count - questions.length;
    const supplemental = await generateLiveGlobalTrivia(remaining + 3).catch(() => []);
    for (const q of supplemental) {
      if (questions.length >= count) break;
      pushUnique(q);
    }
  }

  return shuffle(questions).slice(0, count);
}
