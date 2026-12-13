// One private document for game overrides, one for online ideas. Read from origin and
// condition each write on the exact version read, including first creation.
import { get, put, BlobPreconditionFailedError } from '@vercel/blob';

export const editorStore = {
  async read(name) {
    const result = await get(`editor/${name}.json`, { access: 'private', useCache: false });
    if (!result) return { data: {} };
    return { data: await new Response(result.stream).json(), version: result.blob.etag };
  },
  async write(name, data, version) {
    try {
      await put(`editor/${name}.json`, JSON.stringify(data), {
        access: 'private', contentType: 'application/json', addRandomSuffix: false,
        ...(version ? { ifMatch: version } : { allowOverwrite: false }),
      });
      return true;
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError || (!version && /already exists/i.test(error.message))) return false;
      throw error;
    }
  },
};

export async function update(store, name, change) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, version } = await store.read(name);
    const result = change(data);
    if (result?.status >= 400) return result;
    if (await store.write(name, data, version)) return result;
  }
  throw new Error('Busy updating the editor.');
}
