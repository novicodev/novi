/**
 * The figures a couple can choose to tell their story. The form, the document
 * and the design read this list, so a figure is added here once, with its
 * drawing in the folder of the design.
 */
export const STORY_FIGURES = [
  { id: "dog", label: "Perro", about: "el perro", example: "Luna, que llegó antes que los muebles" },
  { id: "cat", label: "Gato", about: "el gato", example: "Panela, la que de verdad manda en la casa" },
  { id: "coffee", label: "Café", about: "el café", example: "El café de las seis, todos los días" },
  { id: "beach", label: "Playa", about: "la playa", example: "Palomino, donde nos conocimos" },
  { id: "mountains", label: "Montañas", about: "las montañas", example: "El primer viaje, y el frío que hizo" },
  { id: "guitar", label: "Guitarra", about: "la guitarra", example: "La canción que Daniel sí se sabe" },
  { id: "bicycle", label: "Bicicleta", about: "la bicicleta", example: "Los domingos de ciclovía" },
  { id: "suitcase", label: "Maleta", about: "la maleta", example: "Once mudanzas y la misma maleta" },
  { id: "books", label: "Libros", about: "los libros", example: "El libro que nunca le devolvió" },
  { id: "cinema", label: "Cine", about: "el cine", example: "La película que no terminamos de ver" },
  { id: "plane", label: "Avión", about: "el avión", example: "Dos años de vernos en aeropuertos" },
  { id: "football", label: "Fútbol", about: "el fútbol", example: "Cada uno con su equipo, y felices" },
  { id: "cooking", label: "Cocina", about: "la cocina", example: "El ajiaco de los domingos" },
  { id: "camera", label: "Fotografía", about: "la fotografía", example: "La foto que nos tomó un desconocido" },
  { id: "scooter", label: "Moto", about: "la moto", example: "La vuelta larga para llegar a la casa" },
  { id: "music", label: "Música", about: "la música", example: "El primer concierto, bajo la lluvia" },
] as const;

export type StoryFigureId = (typeof STORY_FIGURES)[number]["id"];
export const STORY_FIGURE_IDS = STORY_FIGURES.map(({ id }) => id) as [StoryFigureId, ...StoryFigureId[]];
export const STORY_FIGURE_LIMIT = 3;
/** What fits beside a figure, in three or four lines on a small phone. */
export const STORY_PHRASE_LENGTH = 46;
/** The phrase belongs to its figure, so it stays with it when the couple changes the order. */
export const storyPhraseId = (id: StoryFigureId) => `storyPhrase_${id}`;

/** Designs that carve the figures. The form of any other design does not ask for them. */
export const STORY_FIGURE_DESIGN_IDS: readonly string[] = ["azahar"];
export const asksForStoryFigures = (field: { id: string }) => field.id === "storyFigures" || field.id.startsWith("storyPhrase_");

/** The phrases in the order of their figures, as the couple chose them. Every other field stays in its place. */
export function phrasesInOrder<T extends { id: string }>(fields: T[], answers: Record<string, unknown>): T[] {
  const chosen = String(answers.storyFigures ?? "").split("|").map((id) => `storyPhrase_${id}`), isPhrase = ({ id }: T) => id.startsWith("storyPhrase_");
  const phrases = fields.filter(isPhrase).sort((a, b) => chosen.indexOf(a.id) - chosen.indexOf(b.id));
  return fields.map((field) => (isPhrase(field) ? phrases.shift()! : field));
}
