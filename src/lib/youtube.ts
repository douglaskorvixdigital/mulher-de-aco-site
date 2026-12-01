// A Mulher de Aço TV: the live broadcasts of the magazine's YouTube channel.
export const CHANNEL_ID = "UCn83kicn7c8BO3JNUsdQZmQ"; // "Canal Internacional / a mulher de aço", @mariaalves-m5u
export const CHANNEL_URL = `https://www.youtube.com/channel/${CHANNEL_ID}`;
export const SUBSCRIBE_URL = `${CHANNEL_URL}?sub_confirmation=1`;
/** Plays whatever the channel is broadcasting right now; the player reports an error when it is not live. */
export const LIVE_EMBED = `https://www.youtube-nocookie.com/embed/live_stream?channel=${CHANNEL_ID}`;
export const PLAYER_ORIGIN = "https://www.youtube-nocookie.com";

/** What one message from the player says about the broadcast: on air, off air, or nothing yet. */
export function liveState(data: unknown): "on" | "off" | null {
  if (typeof data !== "string") return null;
  let d: any;
  try { d = JSON.parse(data); } catch { return null; }
  if (d?.event === "onError") return "off";
  const v = d?.info?.videoData;
  return v?.isPlayable === true && typeof v.video_id === "string" && v.video_id !== "" && v.video_id !== "live_stream" ? "on" : null;
}
