export interface ICliente {
  id: number;
  external_id?: string | null;
  name: string;
  priority: number;
}

export interface IClienteNwSync {
  configured: boolean;
  message: string;
  created: number;
  updated: number;
}