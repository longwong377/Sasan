// People who have something to settle with the house, and go on having it. They carry what was done to them, they rise by what they have done, they lead men on the great days, and if they are let go often enough something else comes of it.
import type { PartName } from '../sim/rig';

type Hurt = Partial<Record<PartName, number>>;
export interface Rival { foe: string; name: string; weapon: string; /** Whose weapon it was, or what is to be said about him. */ from: string; /** Killed one of the house, or was let go and has thought about it. */ why: 'killer' | 'spared'; /** Everyone of the house that he has killed. */ slain?: string[]; /** How often he has been let go. */ let?: number; /** What was done to him last time, and has not healed. */ hurt?: Hurt; /** In an earlier telling he got away with it. */ old?: boolean }
const PLACE: Partial<Record<PartName, string>> = { pelvis: 'He sits down carefully, and gets up in two parts.', head: 'He has one eye now, and turns his whole head to look at you.', chest: 'He breathes as if each breath had been counted out to him.', upperArmR: 'His right arm does not go up as far as it did.', foreArmR: 'Two fingers of his right hand stay straight.', upperArmL: 'His left shoulder has set crooked.', foreArmL: 'There is a long white seam down his left arm.', thighR: 'He walks with a hitch, and has learned to hide it, nearly.', thighL: 'He walks with a hitch, and has learned to hide it, nearly.', shinR: 'He limps. You did that.', shinL: 'He limps. You did that.' };
/** Where he was hurt worst, if it was bad enough to be seen. */
export const scar = (h?: Hurt): PartName | null => { const l = (Object.entries(h ?? {}) as [PartName, number][]).filter(([p, w]) => w > 0.12 && PLACE[p]).sort((a, b) => b[1] - a[1]); return l[0]?.[0] ?? null; };
export const seen = (r: Rival): string => { const p = scar(r.hurt); return p ? PLACE[p]! : ''; };
/** What stays of a wound by the time he is met again. Some of it does. */
export const heal = (h?: Hurt): Hurt => Object.fromEntries((Object.entries(h ?? {}) as [PartName, number][]).map(([p, w]) => [p, Math.min(0.34, w * 0.42)]).filter(([, w]) => (w as number) > 0.05));
/** How far he has come by it: 0 nobody, 1 has a name, 2 has a following, 3 has land. */
export const rank = (r: Rival): number => Math.min(3, Math.max(0, (r.slain?.length ?? 0) - 1) + (r.old ? 1 : 0));
export const called = (r: Rival): string => (r.why === 'spared' ? '' : ['the man who did it', 'who has a name for it now', 'who has men of his own', 'who was given land for it'][rank(r)]);
const list = (l: string[]) => (l.length < 2 ? l[0] ?? '' : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);

export function story(r: Rival, weapon: string): string {
  const mark = seen(r); if (r.why === 'killer') { const l = r.slain ?? [r.from];
    if (r.old) return `Your grandmother used to tell this one differently every time, but his name was always the same. He killed ${list(l)}, and nobody ever came for him. He is old enough to have stopped expecting it. The ${weapon} hangs over his door.`;
    return [l.length > 1 ? `He has killed ${list(l)}. ${['', 'People have begun to buy him drinks for it.', 'He has thirty men now who eat at his table, because of your family. He has told them all to keep out of this.', 'The King gave him a village for it, without asking whose sons they had been.'][rank(r)]} He still has the ${weapon}.` : `He killed ${r.from}. He has the ${weapon} to prove it, and has been showing it to people.`, mark].filter(Boolean).join(' '); }
  if ((r.let ?? 0) > 1) return `This is the third time. ${mark || 'He looks well.'} He has brought no one with him, and he has cleaned his weapon as one does for a wedding. He says good morning.`;
  return [r.from || 'He was on his knees in front of you once, and you put your weapon away. He has not slept well since.', mark].filter(Boolean).join(' ');
}
const BOASTS = ['This? I had it from %. He held it badly.', 'You have his chin. I noticed the chin at the time.', 'I have been asked not to boast about %. I get asked a great deal.', 'Another one! How many of you do they keep in there?', 'He said that you would come. It was more or less the last thing that he said.', 'I take no pride in it. Well. I take some.'];
const GRUDGES = ['You should have finished it. I would have.', 'Do you know what they call me now? No. You would not. You had already left.', 'I practised. I want you to know that. Every morning, at that one thing you did.', 'I wanted to thank you first. And then this.'];
export function words(r: Rival): string {
  const k = [...r.name + r.from].reduce((a, c) => a + c.charCodeAt(0), 0), n = r.slain?.length ?? 1; if (r.old) return 'You are late. I had a speech for you, when I was forty.';
  if (r.why === 'killer') return n > 2 ? 'I have nothing against you. I never had anything against any of you. Does nobody in that house stay at home?' : n > 1 ? `You are the ${n === 2 ? 'third' : 'next'}. I do not enjoy it any more. Go home, and I will say that you came.` : BOASTS[k % BOASTS.length].replace('%', r.from);
  return (r.let ?? 0) > 1 ? 'I do not know how to stop. I thought that perhaps you did.' : GRUDGES[k % GRUDGES.length];
}
export function killed(r: Rival, weapon: string): string {
  if (r.why === 'killer') return r.old ? `You take the ${weapon} down from over the door. It has left its shape on the wall in lighter plaster. His granddaughter asks if you want the hook as well.` : (r.slain?.length ?? 1) > 1 ? `The ${weapon} goes home. There are ${r.slain!.length} lines scratched on the grip. The last of them is very faint, as if he had thought twice about it.` : `The ${weapon} goes home. Somebody has scratched a line on the grip, and then another beside it, to make it look like more.`;
  return (r.let ?? 0) > 1 ? 'He seems surprised, and then not. You stay with him until it is over. You had known each other for a long time, in a way.' : 'He asks you, near the end, why you did not do this the first time. You do not have a good answer. He seems to find that funny.';
}
/** He is let go. The killer of a brother pays for it as the law has it: with one of his own children, who comes to live with you. */
export function spared(r: Rival, weapon: string): string {
  if (r.why === 'killer') return `You could, and you do not. There is a law for it, that nobody has used since your grandfather’s time. He lays the ${weapon} down between you, and in the spring his youngest comes to your gate on a mule, with a box, to be a child of your house instead of ${r.from}. ${(r.slain?.length ?? 1) > 1 ? 'He cannot pay for the others. He says so.' : 'The child has already been told where everything is, and asks to see the horses.'}`;
  return (r.let ?? 0) > 1 ? '“Well,” he says, from the ground. “That is that, then.” He gets up and catches your horse for you. When you ride on he is beside you. Neither of you says anything about it, that day or later.' : 'You do it again. You put the weapon away, and he shuts his eyes. “I wish that you would stop that,” he says. But when you look back from the road he is still sitting there, and after a while he takes off his helmet.';
}
/** Which side he would be found leading, when there is a line with nobody in particular in front of it. */
const SIDE: Record<string, string> = { arab: 'mubariz', mubariz: 'mubariz', roman: 'boukellarios' };
export const leads = (r: Rival | undefined, kit?: string): boolean => !!r && r.why === 'killer' && !!kit && SIDE[r.foe] === kit;
