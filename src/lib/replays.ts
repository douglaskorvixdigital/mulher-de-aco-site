// Replays of the Facebook lives on A Mulher de Aço TV: Maria Lucia Vieira's coverage of La Milla Llanera at
// Candelaria Arena, in the order they were broadcast. Titles describe what each recording shows.
export type Replay = { id: string; title: string; summary: string; duration: string; shape: "portrait" | "landscape" };

export const REPLAY_EVENT = "La Milla Llanera at Candelaria Arena";
export const REPLAY_REPORTER = "Maria Lucia Vieira";

export const REPLAYS: Replay[] = [
  { id: "2400006147418402", title: "The ceremony opens under the flags", summary: "Speeches from the stage at Candelaria Arena, with guests seated and the athletes listening from the field.", duration: "1:58", shape: "landscape" },
  { id: "2383414649089638", title: "The night at Candelaria Arena, seen from the field", summary: "A wide view of the stage, the flags of the nations taking part and the giant screen.", duration: "7:37", shape: "portrait" },
  { id: "1936052881093408", title: "A tribute on stage", summary: "A commemorative plaque is presented in front of the organizers and guests.", duration: "2:27", shape: "portrait" },
  { id: "2050244242307045", title: "The women's finalists are called to the stage", summary: "The athletes rise from the audience and walk up to the podium.", duration: "1:04", shape: "landscape" },
  { id: "1159847066457420", title: "Women's podium: medals for the top three", summary: "The three fastest women receive their medals on the La Milla Llanera podium.", duration: "2:18", shape: "portrait" },
  { id: "5325647370996201", title: "Men's podium: the winner takes the microphone", summary: "The men's champion speaks from the top of the podium before the medals are handed out.", duration: "2:56", shape: "landscape" },
  { id: "1807081247035052", title: "An athlete's walk to the stage", summary: "Under the Christmas lights, an athlete crosses the field toward the stage.", duration: "0:37", shape: "landscape" },
  { id: "1704536414390601", title: "All the athletes together on stage", summary: "The night closes with the athletes gathered on stage beneath the flags.", duration: "7:51", shape: "landscape" },
  { id: "1148237991410944", title: "Fireworks and Santa's sleigh light up the night", summary: "Fireworks over the field as Santa's sleigh arrives at the celebration.", duration: "1:41", shape: "landscape" },
  { id: "1376845211082921", title: "On the way home: a message from the plane", summary: "Maria Lucia Vieira shares her impressions of the event on the flight back.", duration: "1:55", shape: "portrait" },
];

export const replayUrl = (r: Replay) => `https://www.facebook.com/atletamoraes/videos/${r.id}/`;
export const replayEmbed = (r: Replay) =>
  `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(replayUrl(r))}&show_text=false&width=${r.shape === "portrait" ? 360 : 560}`;
