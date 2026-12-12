export type ImageCredit = {
  id: string;
  file: string;
  title: string;
  author: string;
  licence: string;
  licence_url: string;
  source_url: string;
  alt: string;
};

// The one free-licence rule: CC BY and CC BY-SA (any version), CC0, public domain. After a version only " IGO" may follow. Nothing else.
const FREE_LICENCE_RE = /^(CC BY(-SA)? \d+(\.\d+)?( IGO)?|CC0( \d+(\.\d+)?)?|Public domain)$/;

export function isFreeLicence(licence: string): boolean {
  return FREE_LICENCE_RE.test(licence.trim());
}

export function imageById(images: ImageCredit[], id: string): ImageCredit | undefined {
  return images.find((i) => i.id === id);
}

// Rules for data/images.csv. `files` are the file names found in src/assets/photos/.
// Only the home page photo (id "hero") may have an empty alt: it is decoration behind the title.
export function checkImages(images: ImageCredit[], files: string[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  images.forEach((img, i) => {
    const where = `images.csv row ${i + 1} (${img.file || "no file"})`;
    if (img.file && !files.includes(img.file)) errors.push(`${where}: file not found in src/assets/photos/`);
    if (!img.licence) errors.push(`${where}: licence is empty`);
    else if (!isFreeLicence(img.licence)) {
      errors.push(`${where}: licence "${img.licence}" is not free (CC BY, CC BY-SA, CC0 or Public domain only)`);
    }
    if (!img.author?.trim()) errors.push(`${where}: author is empty`);
    if (img.id !== "hero" && !img.alt?.trim()) errors.push(`${where}: alt is empty (only the hero photo may have no description)`);
    if (seen.has(img.id)) errors.push(`${where}: duplicate id "${img.id}"`);
    seen.add(img.id);
  });
  return errors;
}
