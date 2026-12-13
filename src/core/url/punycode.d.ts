// The plain name 'punycode' means an old built-in module of Node, so the file is imported directly.
declare module 'punycode/punycode.es6.js' {
  export function decode(input: string): string;
  export function encode(input: string): string;
}
