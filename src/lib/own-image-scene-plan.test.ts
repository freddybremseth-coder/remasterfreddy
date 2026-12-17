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
