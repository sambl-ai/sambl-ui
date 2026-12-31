import axios from 'axios';
import { z } from 'zod';

const product = z.object({ id: z.string(), name: z.string() });
export type Product = z.infer<typeof product>;

export function createCatalog(baseURL: string) {
  const client = axios.create({ baseURL });
  return {
    async getProduct(id: string, signal?: AbortSignal): Promise<Product> {
      const response = await client.get<unknown>(`/products/${encodeURIComponent(id)}`, { signal });
      return product.parse(response.data);
    },
  };
}
