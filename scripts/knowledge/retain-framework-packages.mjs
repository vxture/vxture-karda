/** Retain accepted private package bytes through a public runner using an encrypted transfer only. */
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,realpath} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash,randomBytes,createCipheriv,publicEncrypt,constants} from 'node:crypto';
assert.equal(process.platform,'linux');assert.equal(process.env.GITHUB_ACTIONS,'true');
const temporary=await realpath(process.env.RUNNER_TEMP);
const stage=JSON.parse(await readFile(resolve(temporary,'fw-runtime-stage.json'),'utf8'));
const expected={"@vxturestudio/app-framework":"1e53d86ec515098f9ad3717430b0d2694951e9b4af28dc0154ad0774d0c08f5a","@vxturestudio/app-framework-server":"35c953481b35d6a1c344b89af3524e17c4e0d1dd92195db7c85a57197ebcc079","@vxturestudio/ai-framework":"845b2babf52d68111f0025da244dc750759e7c9d49c21f1197adee1eee32fd22","@vxturestudio/ai-framework-server":"40854df25d0262637bf9b96adc3c27335c411a55d74d4330e0bbbf1b7790da13"};
assert.equal(stage.frameworkSha,'8a8da7321df2f161304a6ea4336e4be43bfb7ad0');assert.equal(stage.designSystem,'18.1.4');
const files=[];
for(const name of ['app-framework','app-framework-server','ai-framework','ai-framework-server']){
 const file='vxturestudio-'+name+'-2.4.0.tgz',bytes=await readFile(resolve(temporary,'karda-fw-tarballs',file));
 const sha256=createHash('sha256').update(bytes).digest('hex');
 assert.equal(sha256,expected['@vxturestudio/'+name]);
 files.push({file,sha256,sha1:createHash('sha1').update(bytes).digest('hex'),integrity:'sha512-'+createHash('sha512').update(bytes).digest('base64'),bytes:bytes.toString('base64')});
}
const original=JSON.parse(await readFile('portals/app/package.json','utf8'));
Object.assign(original.dependencies,{'@vxture/design-system':'18.1.4','@vxturestudio/app-framework':'2.4.0','@vxturestudio/app-framework-server':'2.4.0'});
const body=Buffer.from(JSON.stringify({schemaVersion:1,stage,files,candidateLock:await readFile(resolve(stage.stage,'pnpm-lock.yaml'),'utf8'),desiredManifest:original}));
const metadata={schemaVersion:1,frameworkSha:stage.frameworkSha,sourceDigest:'59f7013d22f9681a7d8f2e6e1311720e3ced9d9c60801d3fc16d36203b5f214d',productSha:stage.sourceSha,mode:'encrypted-package-transfer-only-not-release-evidence',plaintextSha256:createHash('sha256').update(body).digest('hex')};
const aad=Buffer.from(JSON.stringify(metadata)),key=randomBytes(32),iv=randomBytes(12);
const cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(aad);
const encrypted=Buffer.concat([cipher.update(body),cipher.final()]);
const sealed=publicEncrypt({key:"-----BEGIN PUBLIC KEY-----\nMIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAxrZqWHqrrV/lztoI4yc0\nHtc1RsXTlBwTBTtWzp+rL/bmU1d3LFU8jclhhzN2vwdWAnzzPnZTbzdNiHQQjqsG\ng6VY6trD1b6yONrzS5fs6BSXx+fX8YHpywDAs8H5M8utuCe5vRkXVulj9CEvJVWB\n0yayaTTf69z7SCjLRYmh9+AijsOtmAGpyvS/f2bBTePT8NOuc5tTBFKrZh5g7HwE\n6psREGNQN/FLvDxfxA9NrWQXPcjcRUz2NjfnDyQc8JVNBPJPvVJxuhcx5KxFyXkS\nn9B65Q5oYrnsUUpKk7ap3JYxC5tZFWduGpkqdqO/g+apYzqAaL/eksbWj2PzVFy/\nbgby2x9eEusdRLAutM6l7nqQd1Q7zM1mR9fuhWBWUfULzXKf6CeQM31cLbG5z/BP\n8uzWB56DFXWlsPOH0SHo/6mD2Y/Nmjc0WxWbscu8DMHUDeUNOEOpkOPLb+4FasOb\nOuiOfvyto9KuwxWCWDQlgj3Vin97dq/CNGIQxbwhG5+7AgMBAAE=\n-----END PUBLIC KEY-----\n",padding:constants.RSA_PKCS1_OAEP_PADDING,oaepHash:'sha256'},key);
const record={metadata,iv:iv.toString('base64'),sealedKey:sealed.toString('base64'),tag:cipher.getAuthTag().toString('base64'),encrypted:encrypted.toString('base64')};
key.fill(0);
const output=resolve(temporary,'fw-package-retention');await mkdir(output,{recursive:true});
await writeFile(resolve(output,'encrypted-packages.json'),JSON.stringify(record)+'\n');
await writeFile(resolve(output,'transfer.json'),JSON.stringify({...metadata,packages:files.map(({bytes,...file})=>file),plaintextPackagesUploaded:false,releaseRequest:false,productionChanged:false},null,2)+'\n');
console.log('Four accepted package archives retained as authenticated encrypted transfer. No plaintext packages uploaded.');
