export interface Page {
  id: string;
  name: string;
  title: string;
  journalDay: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePageInput {
  title: string;
  journalDay?: number;
}
