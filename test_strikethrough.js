function testRegex(text) {
  const regex = /(^|\s)\+([^\s\n+]+(?:[^\n+]*?[^\s\n+])?)\+(?=$|\s)/g;
  return text.replace(regex, "$1<del>$2</del>");
}
console.log(testRegex("通缩+安全+去中心化"));
console.log(testRegex("DePIN+AI+Robotics"));
console.log(testRegex("这是 +删除线+ 测试"));
console.log(testRegex("+行首删除+"));
console.log(testRegex("结尾删除测试+"));
console.log(testRegex("结尾删除测试 +真的+"));
console.log(testRegex("不能 删除 + 有空格+ 呀"));
