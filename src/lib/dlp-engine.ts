export type DLPFinding = {
  type: string;
  count: number;
};

export const scanForSensitiveData = (text: string): DLPFinding[] => {
  const patterns: Record<string, RegExp> = {
    email: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    creditCard: /\b(?:\d[\ -]*?){13,16}\b/g,
    apiKey: /(?:key|api|token|secret|password|auth)[\s:='"]+([a-zA-Z0-9-_.]{16,})/gi,
    ssn: /\b\d{3}[-.]?\d{2}[-.]?\d{4}\b/g,
    phone: /\b(?:\+?\d{1,3}[-. ]?)?\(?([0-9]{3})\)?[-. ]?([0-9]{3})[-. ]?([0-9]{4})\b/g,
  };

  const findings: DLPFinding[] = [];
  for (const [type, regex] of Object.entries(patterns)) {
    const matches = text.match(regex);
    if (matches) findings.push({ type, count: matches.length });
  }
  return findings;
};

export const isSupportedFile = (filename: string) => {
  const ext = filename.split('.').pop()?.toLowerCase();
  return ['txt', 'md', 'json', 'csv'].includes(ext || '');
};
