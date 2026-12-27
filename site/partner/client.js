// Import this module in a web page with the reference runtime available at
// ../runtime/. Call only after the visitor has reviewed the data and destination.
import { ActionBridgeClient, sameOriginAsset } from '../runtime/action-transport.js';

export async function getQuote(base, args) {
  const url = new URL(base);
  const loopback = ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if (!(url.protocol==='https:' || (loopback && url.protocol==='http:')) ||
      url.username || url.password || url.search || url.hash)
    throw Error('Use a clean HTTPS site folder or a loopback development address.');
  const response = await fetch(sameOriginAsset(url.href,'./agent-manifest.json'),
    {credentials:'omit', redirect:'error', signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw Error('This site did not return a manifest.');
  const manifest = await response.json();
  if (!manifest.networks.some(n=>n.name==='offcut') || !manifest.actions?.bridge ||
      !manifest.actions.agentTools.includes('quote_parts')) throw Error('No Offcut quotation service here.');
  const client = new ActionBridgeClient(sameOriginAsset(url.href,manifest.actions.bridge), 'Offcut');
  try {
    await client.connect();
    const catalog=await client.request('catalog');
    if (!catalog.some(a=>a.name==='quote_parts' && a.effect==='read' && a.availability==='bridge'))
      throw Error('The bridge does not expose a read-only quote.');
    const result=await client.request('execute',{name:'quote_parts',args,requestId:crypto.randomUUID()});
    if (!result.ok) throw Error(result.reason);
    return {catalog:catalog.map(a=>a.name),result};
  } finally { client.dispose(); }
}
