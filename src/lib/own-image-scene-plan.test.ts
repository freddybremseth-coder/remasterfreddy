import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { ownImageScenePlan } from "./own-image-scene-plan";
import { isValidStoryboard } from "../StoryboardEditor";
describe("Own-image scene plan", () => {
  const images = Array.from({length:8},(_,i)=>`https://cdn.example.com/${i}.png`);
  it("uses eight deterministic scene slots compatible with the existing renderer",()=>{
    const plan = ownImageScenePlan(images);
    expect(plan).not.toBeNull();
    expect(isValidStoryboard(plan!)).toBe(true);
    expect(plan![0]).toContain("originalbilde nummer 1");
    expect(plan![7]).toContain("originalbilde nummer 8");
  });
  it("rejects incomplete or duplicate image sets",()=>{
    expect(ownImageScenePlan(images.slice(0,7))).toBeNull();
    expect(ownImageScenePlan([...images.slice(0,7),images[0]])).toBeNull();
  });
  it("branches before AI story generation and invalidates approval on image changes",()=>{
    const source=readFileSync("src/AdminStudio.tsx","utf8");
    const start=source.indexOf("async function showStoryboard");
    const own=source.indexOf("ownImageScenePlan(selected)",start);
    const ai=source.indexOf("await previewSongStoryboard",start);
    expect(own).toBeGreaterThan(start);
    expect(ai).toBeGreaterThan(own);
    expect(source.slice(own,ai)).toContain("visualOnly:true");
    expect(source.slice(own,ai)).toContain("return;");
    expect(source).toContain("songImages[song.id] || []]);");
    expect(source).toContain("visualOnly={matchingPreview.visualOnly}");
  });
});

describe("New video workflow", () => {
  const studio = readFileSync("src/AdminStudio.tsx","utf8");
  it("preserves the image check for the same selection when opening a local scene plan", () => {
    const reset = studio.slice(studio.indexOf("function resetStoryboard("),studio.indexOf("function setActiveSongId("));
    expect(reset).toContain("if (!preserveImageCheck)");
    expect(reset).toContain("setVisualCheck(null)");
    const own = studio.slice(studio.indexOf("if (selected.length > 0)"),studio.indexOf("await previewSongStoryboard"));
    expect(own).toContain("resetStoryboard(true)");
    expect(studio).toContain("if (JSON.stringify(next.customImageUrls || []) !== JSON.stringify(songImages[activeSongId] || [])) resetStoryboard();");
  });
  it("provides an explicit new-video action and labels stored playback as an availability check", () => {
    expect(studio).toContain("Klargjør ny video");
    expect(studio).toContain("Gå til sceneplan og ny MP4");
    expect(studio).toContain("Se om en privat MP4 finnes");
    expect(studio).toContain("if (activeSongRef.current !== song.id) return;");
  });
});

describe("Private full-video action", () => {
  const studio = readFileSync("src/AdminStudio.tsx","utf8");
  const handler = studio.slice(studio.indexOf("async function buildPrivateFullMp4"),studio.indexOf("async function openLastPrivateVideo"));
  it("checks missing preflight on demand rather than disabling the render action",()=>{
    const button = studio.slice(studio.indexOf('className="admin-primary admin-private-full-action"'),studio.indexOf('onClick={() => { void buildPrivateFullMp4(song); }}'));
    expect(button).not.toContain("!serverChecked");
    expect(handler).toContain("if (visualCheck?.songId !== song.id || visualCheck.imagesKey !== imageKey)");
    expect(handler).toContain("await checkSongVideoImages(song.id, preview.scenes, preview.timing)");
    expect(handler.indexOf("await checkSongVideoImages")).toBeLessThan(handler.indexOf("await generatePrivateFullMp4"));
    expect(handler).toContain("checked.checkedImages.length !== selected.length");
  });
  it("still requires an approved plan and exactly eight saved images, and rejects changed selections",()=>{
    expect(handler).toContain("!approved || !preview || selected.length !== 8");
    expect(handler).toContain("savedSongImages[song.id] !== imageKey");
    expect(handler).toContain("fullVideoIntentRef.current !== intent");
    expect(handler).toContain("privateFullVideoLock.current = true");
    expect(handler).toContain("privateFullVideoLock.current = false");
    expect(handler).not.toContain("publishStoredFullVideo(");
  });
});
