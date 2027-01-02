/** Retain the exact candidate bytes from successful real-product validation; encrypted transfer only. */
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,realpath} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash,randomBytes,createCipheriv,publicEncrypt,constants} from 'node:crypto';
assert.equal(process.platform,'linux');assert.equal(process.env.GITHUB_ACTIONS,'true');
const temporary=await realpath(process.env.RUNNER_TEMP);
const stage=JSON.parse(await readFile(resolve(temporary,'fw-review-stage.json'),'utf8'));
assert.equal(stage.frameworkSha,'6deb36d1f5b39c663ea94e2b341e584ef2e31ca6');assert.equal(stage.version,'2.4.1');assert.equal(stage.designSystem,'18.1.4');
assert.equal(stage.artifacts.length,4);
const files=[];
for(const item of stage.artifacts){
 const bytes=await readFile(item.path),sha256=createHash('sha256').update(bytes).digest('hex');assert.equal(sha256,item.sha256);
 files.push({name:item.name,file:item.path.split('/').at(-1),sha256,sha1:createHash('sha1').update(bytes).digest('hex'),integrity:'sha512-'+createHash('sha512').update(bytes).digest('base64'),bytes:bytes.toString('base64')});
}
const body=Buffer.from(JSON.stringify({schemaVersion:1,stage,files}));
const metadata={schemaVersion:1,frameworkSha:stage.frameworkSha,sourceDigest:stage.frameworkSourceDigest,productSha:stage.productSha,mode:'encrypted-package-transfer-only-not-release-evidence',plaintextSha256:createHash('sha256').update(body).digest('hex')};
const aad=Buffer.from(JSON.stringify(metadata)),key=randomBytes(32),iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(aad);
const encrypted=Buffer.concat([cipher.update(body),cipher.final()]);
const sealed=publicEncrypt({key:"-----BEGIN PUBLIC KEY-----\nMIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAmP2zuY8Lh4ID7mI1b7rP\ncBjn8nW5fozW3iPfxqBG1okxPbA+NeBbiGWKzXg/cYaIyErN08moMDDVwKEVcV6T\nFI4ZYNJYurLRCbfbGKhSyRnhh/6TwOZMvrJy+0bo8pV1aCDkNd+5qxPc0s/aHpn4\nKVSg2MUAW/mpUiGbAKeQjL82TPOdLnDZyCXO2Y6GYShPp6l0VRfnbYAHda2Wczc5\nNDNBO8J5pa+6ol1FwW7QEb8EOHM1PMan2IGQ44ylKHKuol6n56j5GgVPa5N+9/IT\nzUQ+lk/c19Bss/DbKJ+EOv7N8fpC4q/cgNnRInw74m3D4R0Lu8H0kFz4LcHsn/+G\nMd8UVY4t7R3va14C9yvIdjPz1YHq4XwJiBlcMEPndIR5F0ncWQmSSy+TahM3cj+4\nAxEggQDzouCLqv+YY1PfSEaJC+Rh4MHUXMWeFU7sxiNdkK5Bgp/tCz2ml+pognRs\nmA85BgI4Zh3jJiBfnZyw2s8lBGUNhBVpXxJg6gkFFwXtAgMBAAE=\n-----END PUBLIC KEY-----\n",padding:constants.RSA_PKCS1_OAEP_PADDING,oaepHash:'sha256'},key);
const record={metadata,iv:iv.toString('base64'),sealedKey:sealed.toString('base64'),tag:cipher.getAuthTag().toString('base64'),encrypted:encrypted.toString('base64')};key.fill(0);
const output=resolve(temporary,'fw-2-4-1-transfer');await mkdir(output,{recursive:true});
await writeFile(resolve(output,'encrypted-packages.json'),JSON.stringify(record)+'\n');
await writeFile(resolve(output,'transfer.json'),JSON.stringify({...metadata,packages:files.map(({bytes,...item})=>item),plaintextPackagesUploaded:false,releaseRequest:false,productionChanged:false},null,2)+'\n');
console.log('Same four candidate packages retained through authenticated encrypted transfer only.');
