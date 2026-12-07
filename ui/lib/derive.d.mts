export const NAME_RE: RegExp;
export type DeriveInput = { parent: string; name: string; version: string; changes: string[]; description: string };
export function formatChanges(changes: string[]): string;
export function validate(input: DeriveInput, existing: string[]): Partial<Record<"name" | "version" | "changes" | "parent" | "description", string>>;
export function derivedMetadata(parentMeta: Record<string, string>, parentName: string, input: Pick<DeriveInput, "version" | "changes">): Record<string, string>;
export function setTomlKeys(src: string, section: string, values: Record<string, string | null | undefined>): string;
export function derivedTaskToml(parentToml: string, parentMeta: Record<string, string>, parentName: string, input: Omit<DeriveInput, "parent">): string;
