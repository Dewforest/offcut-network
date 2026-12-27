import { quote } from '../quote.js';

// The isolated frame loads the solver only. It has no job or storage dependency.
export function registerActions(actions) {
  actions.register({...quote, availability:'bridge', callerOrigins:['*']});
}
