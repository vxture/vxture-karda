import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {crc32} from 'node:zlib';
import {visualImageMetadata,renderVisualImage} from './image';

test('image derivatives orient originals before cropping and keep exact pixel coordinates',async()=>{
 const bytes=await sharp({create:{width:80,height:40,channels:3,background:'white'}}).jpeg().withMetadata({orientation:6}).toBuffer();
 assert.deepEqual(await visualImageMetadata(bytes),{width:40,height:80});
 const result=await renderVisualImage(bytes,'0,0,0.5,0.5');
 assert.equal(result.width,20);assert.equal(result.height,40);
 assert.equal(result.image.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 for(const region of ['0,0,0,1','0,0,1,2','0,0,1,1,1','NaN,0,1,1'])await assert.rejects(renderVisualImage(bytes,region),/visual_invalid_region/);
});
test('image handling rejects unsupported formats, corrupt input, multiple frames and pixel expansion',async()=>{
 await assert.rejects(visualImageMetadata(Buffer.from('invalid')));
 const webp=await sharp({create:{width:2,height:2,channels:3,background:'white'}}).webp().toBuffer();
 await assert.rejects(visualImageMetadata(webp),/visual_image_budget/);
 const oversized=await sharp({create:{width:5000,height:4001,channels:3,background:'white'}}).png().toBuffer();
 await assert.rejects(visualImageMetadata(oversized));
 const png=await sharp({create:{width:2,height:2,channels:3,background:'white'}}).png().toBuffer();
 const frame=Buffer.alloc(20);frame.writeUInt32BE(8);frame.write('acTL',4);frame.writeUInt32BE(2,8);frame.writeUInt32BE(crc32(frame.subarray(4,16)),16);
 const animated=Buffer.concat([png.subarray(0,33),frame,png.subarray(33)]);
 await assert.rejects(visualImageMetadata(animated),/visual_image_budget/);
});
test('display derivatives stay bounded without enlarging small originals',async()=>{
 const large=await sharp({create:{width:2000,height:1000,channels:3,background:'white'}}).png().toBuffer();
 const output=await renderVisualImage(large);assert.equal(output.width,1600);assert.equal(output.height,800);
 const small=await sharp({create:{width:20,height:10,channels:3,background:'white'}}).png().toBuffer();
 const original=await renderVisualImage(small);assert.equal(original.width,20);assert.equal(original.height,10);
});
