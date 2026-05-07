function testRegex(text) {
  const regex = /(^|[\s([{\u201c\u2018（《【‘“])\+([^\s\n+]+(?:[^\n+]*?[^\s\n+])?)\+(?=$|[\s.,;?!:\-)\]}\u201d\u2019，。！、？》】’”）])/g;
  return text.replace(regex, "$1<del>$2</del>");
}
console.log(testRegex("通缩+安全+去中心化"));
console.log(testRegex("DePIN+AI+Robotics"));
console.log(testRegex("这是(+删除线+)测试"));
console.log(testRegex("（+中文括号+）"));
console.log(testRegex("由于 +这个原因+，所以..."));
