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
