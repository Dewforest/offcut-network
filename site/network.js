// The reference loader checks missing tools. Also reject names that shadow
// an earlier definition and a front agent that differs from the public manifest.
export function checkIdentity({network, manifest}) {
  const names = network.config.tools.map(t=>t.name);
  if (new Set(names).size!==names.length) throw Error('Duplicate names in the agent network.');
  const published = manifest.networks.find(n=>n.name===network.name);
  if (published?.front_man!==network.findFrontMan()) throw Error('Front agent differs from the manifest.');
}
