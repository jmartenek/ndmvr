import { Image } from "@react-three/uikit";
import { useXR } from "@react-three/xr";
import { makeImage } from "jsroot";
import { useEffect, useState } from "react";
import { LinearFilter, SRGBColorSpace, Texture, TextureLoader } from "three";

export function CanvasPadView({ padId, value }: { padId: string; value: unknown }) {
  const [texture, setTexture] = useState<Texture | null>(null);
  const session = useXR((state) => state.session);

  const width = session ? 960 : 640;
  const height = session ? 720 : 480;

  useEffect(() => {
    if (!value) return;
    let cancelled = false;
    let loadedTexture: Texture | null = null;

    makeImage({
      format: "png",
      option: "pE",
      object: value,
      width: width * 2,
      height: height * 2,
    })
      .then((png) => {
        if (cancelled || !png) return;

        new TextureLoader().load(png, (tex) => {
          if (cancelled) {
            tex.dispose();
            return;
          }
          tex.colorSpace = SRGBColorSpace;
          tex.generateMipmaps = false;
          tex.minFilter = LinearFilter;
          tex.magFilter = LinearFilter;
          tex.anisotropy = 16;
          tex.needsUpdate = true;

          loadedTexture = tex;
          setTexture((prev) => {
            prev?.dispose();
            return tex;
          });
        });
      })
      .catch((err) => {
        console.warn(`Skipping unsupported object type for pad ${padId}:`, err);
      });

    return () => {
      cancelled = true;
      loadedTexture?.dispose();
    };
  }, [value, width, height, padId]);

  if (!texture) return null;

  return <Image src={texture} width={width} height={height} borderRadius={10} />;
}
