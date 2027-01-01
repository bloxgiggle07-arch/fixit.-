/** The same text without formatting marks, for short previews on cards. */
export const plain = (text: string) =>
  text.replace(/^```.*$/gm, "").replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/`([^`\n]+)`/g, "$1")
    .replace(/(?<![\w*])\*(?=\S)([^*\n]*[^*\s])\*(?![\w*])/g, "$1").replace(/^\s*[-*] +/gm, "• ");
