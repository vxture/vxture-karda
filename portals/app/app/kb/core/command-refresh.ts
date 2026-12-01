/** A confirmed write stays confirmed even when a subsequent read fails. */
export async function refreshConfirmed(reads:Array<()=>Promise<unknown>>){const results=await Promise.allSettled(reads.map(read=>Promise.resolve().then(read)));return results.every(r=>r.status==='fulfilled');}
export const savedRefreshPending='操作已保存，但最新状态读取失败。请刷新后再继续，勿重复提交。';
