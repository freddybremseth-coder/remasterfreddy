import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PipelineAssets from "./PipelineAssets";
import { AdminImage, loadImageBank, loadRemasterVisualLibrary, uploadImageAsset, PipelineOptions } from "./lib/admin-api";

vi.mock("./lib/admin-api", () => ({
  loadImageBank: vi.fn(),
  uploadImageAsset: vi.fn(),
  loadRemasterVisualLibrary: vi.fn(),
}));

const loadImageBankMock = vi.mocked(loadImageBank);
const loadVisualLibraryMock = vi.mocked(loadRemasterVisualLibrary);

function image(overrides: Partial<AdminImage>): AdminImage {
  return {
    id: overrides.id || "asset-1",
    url: overrides.url || "https://cdn.example.com/asset.jpg",
    name: overrides.name || "Asset",
    kind: overrides.kind || "image",
    thumbnail_url: overrides.thumbnail_url ?? null,
  };
}

function renderAssets(value: PipelineOptions = {}, onOpenImageBank = vi.fn()) {
  const onChange = vi.fn();
  const result = render(
    <PipelineAssets value={value} onChange={onChange} onOpenImageBank={onOpenImageBank} />,
  );
  return { ...result, onChange, onOpenImageBank };
}

describe("PipelineAssets", () => {
  beforeEach(() => {
    loadImageBankMock.mockReset();
    vi.mocked(uploadImageAsset).mockReset();
    loadVisualLibraryMock.mockReset();
  });

  it("shows empty states, default selections, and image-bank links when no assets exist", async () => {
    loadImageBankMock.mockResolvedValue([]);
    const { onOpenImageBank } = renderAssets();

    expect(await screen.findByText("Ingen logoer er lastet opp")).toBeInTheDocument();
    expect(screen.getByText("Ingen egne thumbnails er lastet opp")).toBeInTheDocument();
    expect(screen.getByText("Ingen slideshow-bilder er lastet opp")).toBeInTheDocument();
    expect(screen.getByText("0 slideshow-bilder")).toBeInTheDocument();
    expect(screen.getByText("0 logoer")).toBeInTheDocument();
    expect(screen.getByText("0 thumbnails")).toBeInTheDocument();

    expect(screen.getByRole("combobox", { name: "Logo" })).toHaveValue("");
    expect(screen.getByRole("combobox", { name: "Thumbnail" })).toHaveValue("");
    expect(screen.getByRole("option", { name: "Ingen egen logo" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "AI-generert thumbnail" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Gå til Bildebank og last opp logo" }));
    fireEvent.click(screen.getByRole("button", { name: "Gå til Bildebank og last opp thumbnail" }));
    fireEvent.click(screen.getByRole("button", { name: "Gå til Bildebank og last opp bilder" }));

    expect(onOpenImageBank).toHaveBeenNthCalledWith(1, "logo");
    expect(onOpenImageBank).toHaveBeenNthCalledWith(2, "thumbnail");
    expect(onOpenImageBank).toHaveBeenNthCalledWith(3, "image");
  });

  it("offers OpenArt only as a deliberate external image-bank workflow", async () => {
    loadImageBankMock.mockResolvedValue([]);
    renderAssets();
    const link = screen.getByRole("link", { name: "Åpne OpenArt bildestudio" });
    expect(link).toHaveAttribute("href", "https://realtyflow.chatgenius.pro/image-studio?source=remaster&provider=openart");
    expect(link).toHaveAttribute("target", "_blank");
    expect(screen.getByText(/Video krever et godkjent storyboard og valgte bilder/)).toBeInTheDocument();
    expect(screen.getByText(/kan ikke håndheve en kontoomfattende beløpsgrense/)).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Oppdater" })).toBeInTheDocument();
  });

  it("filters image, logo, and thumbnail assets into the correct controls", async () => {
    loadImageBankMock.mockResolvedValue([
      image({ id: "slide-1", kind: "image", name: "Slide A", url: "https://cdn.example.com/slide-a.jpg" }),
      image({ id: "logo-1", kind: "logo", name: "Logo A", url: "https://cdn.example.com/logo-a.png" }),
      image({
        id: "thumb-1",
        kind: "thumbnail",
        name: "Thumbnail A",
        url: "https://cdn.example.com/thumb-a.jpg",
      }),
    ]);

    renderAssets();

    expect(await screen.findByText("1 slideshow-bilder")).toBeInTheDocument();
    expect(screen.getByText("1 logoer")).toBeInTheDocument();
    expect(screen.getByText("1 thumbnails")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Logo A" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Thumbnail A" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Slide A/ })).toBeInTheDocument();

    const logoSelect = screen.getByRole("combobox", { name: "Logo" });
    const thumbnailSelect = screen.getByRole("combobox", { name: "Thumbnail" });

    expect(within(logoSelect).queryByRole("option", { name: "Thumbnail A" })).not.toBeInTheDocument();
    expect(within(thumbnailSelect).queryByRole("option", { name: "Logo A" })).not.toBeInTheDocument();
  });

  it("renders previews for the selected logo and selected thumbnail", async () => {
    loadImageBankMock.mockResolvedValue([
      image({
        id: "logo-1",
        kind: "logo",
        name: "Re-Master logo",
        url: "https://cdn.example.com/logo.png",
        thumbnail_url: "https://cdn.example.com/logo-preview.png",
      }),
      image({
        id: "thumb-1",
        kind: "thumbnail",
        name: "Midnight thumbnail",
        url: "https://cdn.example.com/thumb.jpg",
        thumbnail_url: "https://cdn.example.com/thumb-preview.jpg",
      }),
    ]);

    renderAssets({
      logoUrl: "https://cdn.example.com/logo.png",
      customThumbnailUrl: "https://cdn.example.com/thumb.jpg",
    });

    const logoPreview = await screen.findByAltText("Re-Master logo");
    const thumbnailPreview = screen.getByAltText("Midnight thumbnail");

    expect(logoPreview).toHaveAttribute("src", "https://cdn.example.com/logo-preview.png");
    expect(thumbnailPreview).toHaveAttribute("src", "https://cdn.example.com/thumb-preview.jpg");
  });

  it("never accepts a ninth video image", async () => {
    loadImageBankMock.mockResolvedValue([
      ...Array.from({ length: 8 }, (_, i) => image({
        id: `selected-${i}`, name: `Bilde ${i}`, url: `https://cdn.example.com/${i}.jpg`,
      })),
      image({ id: "ninth", name: "Bilde ni", url: "https://cdn.example.com/ninth.jpg" }),
    ]);
    const selected = Array.from({ length: 8 }, (_, i) => `https://cdn.example.com/${i}.jpg`);
    const { onChange } = renderAssets({ customImageUrls: selected });
    fireEvent.click(await screen.findByRole("button", { name: /Bilde ni/ }));
    expect(screen.getByRole("alert")).toHaveTextContent("Maks åtte bilder");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("keeps the save action above a large paginated music gallery and calls the correct save handler", async () => {
    loadImageBankMock.mockResolvedValue([]);
    loadVisualLibraryMock.mockResolvedValue({
      images: Array.from({ length: 24 }, (_, i) => image({
        id: `music-${i}`, name: `Disco motiv ${i}`,
        url: `https://cdn.example.com/music-${i}.png`,
      })),
      total: 930, page: 0, limit: 24, source: "music",
    });
    const onSaveSelection = vi.fn();
    const onCheckSelection = vi.fn();
    const { container } = render(
      <PipelineAssets value={{ customImageUrls: ["https://cdn.example.com/music-0.png"] }}
        onChange={vi.fn()} onOpenImageBank={vi.fn()}
        onSaveSelection={onSaveSelection} saveSelectionDisabled={false}
        selectionSaved={false} onCheckSelection={onCheckSelection} checkSelectionDisabled={true} />,
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Bildesamling" }), {
      target: { value: "music" },
    });
    expect(await screen.findByText("930 bilder i valgt samling · 1 av maks 8 videobilder valgt.")).toBeInTheDocument();
    const toolbar = screen.getByRole("group", { name: "Lagre og kontroller videobilder" });
    const gallery = container.querySelector(".pipeline-slide-grid");
    expect(gallery).not.toBeNull();
    expect(toolbar.compareDocumentPosition(gallery!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const save = within(toolbar).getByRole("button", { name: "Lagre bildevalg" });
    expect(save).toBeEnabled();
    fireEvent.click(save);
    expect(onSaveSelection).toHaveBeenCalledTimes(1);
    expect(within(toolbar).getByRole("button", { name: "Kontroller bilder" })).toBeDisabled();
    expect(onCheckSelection).not.toHaveBeenCalled();
  });

  it("shows saved state and disables unnecessary repeated save clicks", async () => {
    loadImageBankMock.mockResolvedValue([]);
    const onSaveSelection = vi.fn();
    render(
      <PipelineAssets value={{ customImageUrls: [] }} onChange={vi.fn()}
        onOpenImageBank={vi.fn()} onSaveSelection={onSaveSelection}
        selectionSaved saveSelectionDisabled />,
    );
    expect(await screen.findByText("Lagret på sangen")).toBeInTheDocument();
    const save = screen.getByRole("button", { name: "Lagre bildevalg" });
    expect(save).toBeDisabled();
    fireEvent.click(save);
    expect(onSaveSelection).not.toHaveBeenCalled();
  });

  it("loads disco and art previews from the shared Supabase library without auto-selecting them", async () => {
    loadImageBankMock.mockResolvedValue([]);
    loadVisualLibraryMock.mockImplementation(async options => ({
      images: [image({
        id: options.source === "music" ? "music-1" : "art-1",
        url: options.source === "music" ? "https://cdn.example.com/disco.png" : "https://cdn.example.com/art.webp",
        name: options.source === "music" ? "Disco motiv" : "Kunstverk",
      })],
      total: 1, page: 0, limit: 24, source: options.source,
    }));
    const { onChange } = renderAssets();
    const sourceSelect = screen.getByRole("combobox", { name: "Bildesamling" });
    fireEvent.change(sourceSelect, { target: { value: "music" } });
    expect(await screen.findByRole("button", { name: /Disco motiv/ })).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Disco motiv/ }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({
      customImageUrls: ["https://cdn.example.com/disco.png"],
    }));
    fireEvent.change(sourceSelect, { target: { value: "art" } });
    expect(await screen.findByRole("button", { name: /Kunstverk/ })).toBeInTheDocument();
    expect(loadVisualLibraryMock).toHaveBeenCalledWith(expect.objectContaining({ source: "art" }));
  });

  it("refetches assets when the refresh token changes", async () => {
    loadImageBankMock
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        image({ id: "logo-1", kind: "logo", name: "Fresh logo", url: "https://cdn.example.com/fresh.png" }),
      ]);

    const onChange = vi.fn();
    const onOpenImageBank = vi.fn();
    const { rerender } = render(
      <PipelineAssets value={{}} onChange={onChange} refreshToken={0} onOpenImageBank={onOpenImageBank} />,
    );

    expect(await screen.findByText("0 logoer")).toBeInTheDocument();

    rerender(<PipelineAssets value={{}} onChange={onChange} refreshToken={1} onOpenImageBank={onOpenImageBank} />);

    await waitFor(() => expect(loadImageBankMock).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("1 logoer")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Fresh logo" })).toBeInTheDocument();
  });
});

describe("Direct film-builder uploads", () => {
  beforeEach(() => {
    loadImageBankMock.mockReset();
    loadImageBankMock.mockResolvedValue([]);
    vi.mocked(uploadImageAsset).mockReset();
  });

  it("uploads multiple local images and selects them in order without replacing existing choices", async () => {
    const first = image({id:"new-1",url:"https://cdn.example.com/new-1.png",name:"Nytt 1"});
    const second = image({id:"new-2",url:"https://cdn.example.com/new-2.png",name:"Nytt 2"});
    vi.mocked(uploadImageAsset).mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    const {onChange} = renderAssets({customImageUrls:["https://cdn.example.com/old.png"]});
    const input = screen.getByLabelText("Last opp videobilder");
    await waitFor(() => expect(input).toBeEnabled());
    const files = [new File(["a"],"first.png",{type:"image/png"}),new File(["b"],"second.png",{type:"image/png"})];
    fireEvent.change(input,{target:{files}});
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({customImageUrls:["https://cdn.example.com/old.png",first.url,second.url]})));
    expect(uploadImageAsset).toHaveBeenNthCalledWith(1,files[0],"image");
    expect(uploadImageAsset).toHaveBeenNthCalledWith(2,files[1],"image");
  });

  it("uploads one thumbnail and retains existing video choices", async () => {
    const thumb = image({id:"thumb",kind:"thumbnail",url:"https://cdn.example.com/cover.png",name:"Cover"});
    vi.mocked(uploadImageAsset).mockResolvedValue(thumb);
    const {onChange} = renderAssets({customImageUrls:["https://cdn.example.com/old.png"]});
    const input = screen.getByLabelText("Last opp thumbnail");
    await waitFor(() => expect(input).toBeEnabled());
    const file = new File(["a"],"cover.png",{type:"image/png"});
    fireEvent.change(input,{target:{files:[file]}});
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({customThumbnailUrl:thumb.url,customImageUrls:["https://cdn.example.com/old.png"]})));
    expect(uploadImageAsset).toHaveBeenCalledWith(file,"thumbnail");
  });

  it("blocks unsupported formats and selections above the eight-image limit", async () => {
    const {onChange} = renderAssets({customImageUrls:Array.from({length:7},(_,i)=>`https://cdn.example.com/${i}.png`)});
    const input = screen.getByLabelText("Last opp videobilder");
    await waitFor(() => expect(input).toBeEnabled());
    const file = new File(["a"],"bad.gif",{type:"image/gif"});
    fireEvent.change(input,{target:{files:[file]}});
    expect(await screen.findByRole("alert")).toHaveTextContent("JPG, PNG eller WebP");
    fireEvent.change(input,{target:{files:[new File(["a"],"a.png",{type:"image/png"}),new File(["b"],"b.png",{type:"image/png"})]}});
    expect(await screen.findByRole("alert")).toHaveTextContent("plass til 1");
    expect(uploadImageAsset).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows upload failures without changing the selection", async () => {
    vi.mocked(uploadImageAsset).mockRejectedValue(new Error("Nettverksfeil"));
    const {onChange} = renderAssets();
    const input = screen.getByLabelText("Last opp thumbnail");
    await waitFor(() => expect(input).toBeEnabled());
    fireEvent.change(input,{target:{files:[new File(["a"],"cover.png",{type:"image/png"})]}});
    expect(await screen.findByRole("alert")).toHaveTextContent("Nettverksfeil");
    expect(onChange).not.toHaveBeenCalled();
  });
});
