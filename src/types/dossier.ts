export type ViewTab = 'brief' | 'stukken' | 'termijnen' | 'quorum';

export type DocumentStatus = 'openstaand' | 'deels' | 'ontvangen' | 'geweigerd';

export interface NoticeFields {
  subject: string;
  salutation: string;
  recipientEmails: string;
  sendDate: string; // YYYY-MM-DD
  alvDate: string; // YYYY-MM-DD
  senderName: string;
  senderUnit: string;
  managerEntity: string;
  courtName: string;
  agendaFocus: string;
  introParagraph: string;
  legalBasisParagraph: string;
  item1Title: string;
  item1Body: string;
  item2Title: string;
  item2Body: string;
  item3Title: string;
  item3Body: string;
  item4Title: string;
  item4Body: string;
  escalationPara1: string;
  escalationPara2: string;
}

export interface TextImprovement {
  id: string;
  field: keyof NoticeFields;
  label: string;
  category: 'Typfout' | 'Grammatica' | 'Juridisch';
  originalSnippet: string;
  improvedSnippet: string;
  explanation: string;
}

export interface RequestedDocument {
  id: string;
  code: string;
  title: string;
  legalBasis: string;
  description: string;
  status: DocumentStatus;
  receivedAt: string;
  completenessNotes: string;
}

export interface CorrespondenceLogEntry {
  id: string;
  date: string;
  direction: 'Uitgaand' | 'Inkomend' | 'Notitie';
  counterparty: string;
  summary: string;
}

export interface QuorumCalculation {
  totalVotes: number;
  quorumPercentage: number;
  largeOwnerVotes: number;
  presentAtOpeningWithoutLargeOwner: number;
  votesForWithout: number;
  votesAgainstWithout: number;
  votesBlankWithout: number;
  votesAbstainWithout: number;
  largeOwnerVoteChoice: 'voor' | 'tegen' | 'blanco' | 'onthouding';
}
