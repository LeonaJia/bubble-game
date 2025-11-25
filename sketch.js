let handpose, video, predictions = [];
let bubbles = [], particles = [];
let score = 0, timer = 30, shakeDuration = 0;
let gameState = "loading"; 
let popSound;
let handposeReady = false;
let modelLoading = true;

// 魔法光球相关
let magicOrb = { x: 0, y: 0, size: 60 };
let orbTrail = [];
let trailLength = 8;
let detectionRadius = 50;

// --------- 预加载音效 ---------
function preload() {
  popSound = loadSound('pop.wav', 
    () => console.log("音效加载成功"),
    (err) => {
      console.error("音效加载失败:", err);
      popSound = { play: function() { console.log("播放音效"); } };
    }
  );
}

// --------- 泡泡类 ---------
class Bubble {
  constructor() {
    this.x = random(width);
    this.y = random(height);
    this.r = random(30, 60);
    this.col = color(random(100, 255), random(100, 255), random(100, 255), 180);
    this.speed = random(0.5, 2);
    this.popped = false;
  }
  
  move() {
    this.y -= this.speed;
    if(this.y < -this.r){
      this.y = height + this.r;
      this.x = random(width);
    }
  }
  
  show(){
    noStroke();
    fill(this.col);
    ellipse(this.x, this.y, this.r);
    
    // 泡泡高光
    fill(255, 255, 255, 100);
    ellipse(this.x - this.r * 0.2, this.y - this.r * 0.2, this.r * 0.3);
  }
}

// --------- 爆炸粒子 ---------
class Particle {
  constructor(x, y, col) {
    this.x = x;
    this.y = y;
    this.vx = random(-3, 3);
    this.vy = random(-3, 3);
    this.alpha = 255;
    this.col = col;
  }
  
  move() {
    this.x += this.vx;
    this.y += this.vy;
    this.alpha -= 8;
  }
  
  show() {
    noStroke();
    fill(red(this.col), green(this.col), blue(this.col), this.alpha);
    ellipse(this.x, this.y, 5);
  }
  
  isDead(){ return this.alpha <= 0; }
}

// --------- setup ---------
function setup(){
  let canvas = createCanvas(640, 480);
  canvas.parent('gameCanvas');
  
  // 创建视频
  video = createCapture(VIDEO);
  video.size(640, 480);
  video.hide();

  console.log("开始加载手势识别模型...");
  
  handpose = ml5.handpose(video, { 
    flipHorizontal: false,
    maxContinuousChecks: 10,
    detectionConfidence: 0.8,
    scoreThreshold: 0.75
  }, modelReady);
  
  handpose.on("predict", results => {
    predictions = results;
  });

  setTimeout(() => {
    if(modelLoading) {
      console.log("模型加载超时，启用鼠标控制");
      modelLoading = false;
      handposeReady = false;
      gameState = "start";
      select('#loading').html('模型加载超时，已启用鼠标控制<br>点击开始游戏');
    }
  }, 15000);

  // 创建初始泡泡
  for(let i = 0; i < 10; i++) {
    bubbles.push(new Bubble());
  }
}

function modelReady() {
  console.log("手势识别模型加载完成!");
  handposeReady = true;
  modelLoading = false;
  gameState = "start";
  select('#loading').html('模型加载完成!<br>用魔法光球触碰泡泡<br>点击开始游戏');
}

// --------- draw ---------
function draw(){
  if(gameState === "loading"){
    drawLoadingScreen();
    return;
  }

  if(gameState === "start"){
    drawStartScreen();
    return;
  }

  if(gameState === "end"){
    drawEndScreen();
    return;
  }

  // 游戏进行中
  drawGame();
}

function drawLoadingScreen() {
  background(50);
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(20);
  text("正在加载手势识别模型...", width/2, height/2);
  textSize(16);
  text("这可能需要几秒钟时间", width/2, height/2 + 30);
}

function drawStartScreen() {
  background(50);
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(36);
  text("魔法光球泡泡游戏", width/2, height/2 - 40);
  textSize(20);
  text(handposeReady ? "用魔法光球触碰泡泡" : "用魔法光球触碰泡泡", width/2, height/2);
  textSize(24);
  fill(255, 220, 100);
  text("点击屏幕开始", width/2, height/2 + 40);
}

function drawEndScreen() {
  background(0);
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(36);
  text("游戏结束！", width/2, height/2 - 30);
  text("你的分数: " + score, width/2, height/2 + 30);
  textSize(20);
  fill(255, 220, 100);
  text("点击屏幕重新开始", width/2, height/2 + 70);
}

function drawGame() {
  // 游戏背景效果
  if(shakeDuration > 0){
    background(random(200,255), random(200,255), random(200,255));
    translate(random(-5,5), random(-5,5));
    shakeDuration--;
  } else {
    background(0, 50);
  }

  // 显示视频 - 使用镜像显示
  push();
  translate(width, 0);
  scale(-1, 1);
  image(video, 0, 0, width, height);
  pop();

  // 更新倒计时
  if(frameCount % 60 === 0 && timer > 0) timer--;
  if(timer === 0) gameState = "end";

  // 更新和显示泡泡
  bubbles.forEach(b => { 
    if(!b.popped) {
      b.move(); 
      b.show(); 
    }
  });

  // 更新和显示粒子
  for(let i = particles.length - 1; i >= 0; i--){
    particles[i].move();
    particles[i].show();
    if(particles[i].isDead()) particles.splice(i, 1);
  }

  // 手势或鼠标检测
  if(handposeReady) {
    drawMagicOrb();
  } else {
    drawMouse();
  }

  // 显示游戏信息
  fill(255);
  textSize(24);
  textAlign(LEFT, TOP);
  text("分数: " + score, 20, 20);
  text("时间: " + timer, 20, 50);
}

// --------- 魔法光球绘制与检测 ---------
function drawMagicOrb(){
  if(predictions.length > 0){
    const hand = predictions[0].landmarks;
    
    // 计算手掌中心点
    let thumbTip = hand[4];
    let indexTip = hand[8];
    let middleTip = hand[12];
    let ringTip = hand[16];
    let pinkyTip = hand[20];
    let wrist = hand[0];
    
    // 镜像翻转坐标
    let thumb = createVector(width - thumbTip[0], thumbTip[1]);
    let index = createVector(width - indexTip[0], indexTip[1]);
    let middle = createVector(width - middleTip[0], middleTip[1]);
    let ring = createVector(width - ringTip[0], ringTip[1]);
    let pinky = createVector(width - pinkyTip[0], pinkyTip[1]);
    let wristPos = createVector(width - wrist[0], wrist[1]);
    
    // 计算手掌中心点
    let palmX = (thumb.x + index.x + middle.x + ring.x + pinky.x + wristPos.x) / 6;
    let palmY = (thumb.y + index.y + middle.y + ring.y + pinky.y + wristPos.y) / 6;
    
    // 更新魔法光球位置
    magicOrb.x = palmX;
    magicOrb.y = palmY;
    
    // 添加到轨迹
    orbTrail.push(createVector(palmX, palmY));
    
    // 限制轨迹长度
    if(orbTrail.length > trailLength) {
      orbTrail.shift();
    }
    
    // 绘制拖尾轨迹
    drawOrbTrail();
    
    // 绘制魔法光球
    drawOrb();
    
    // 检测光球与泡泡的碰撞
    checkOrbBubbleCollision();
    
  } else {
    // 没有检测到手时清空轨迹
    orbTrail = [];
  }
}

// --------- 绘制拖尾轨迹 ---------
function drawOrbTrail() {
  for(let i = 0; i < orbTrail.length; i++) {
    let alpha = map(i, 0, orbTrail.length - 1, 30, 120);
    let size = map(i, 0, orbTrail.length - 1, 15, magicOrb.size * 0.4);
    
    // 柔和的黄色拖尾
    drawingContext.shadowBlur = 15;
    drawingContext.shadowColor = color(255, 220, 150, alpha * 0.8);
    
    fill(255, 230, 180, alpha);
    noStroke();
    ellipse(orbTrail[i].x, orbTrail[i].y, size, size);
    
    drawingContext.shadowBlur = 0;
  }
}

// --------- 绘制魔法光球 ---------
function drawOrb() {
  // 外层柔光光晕
  drawingContext.shadowBlur = 25;
  drawingContext.shadowColor = color(255, 240, 180, 100);
  
  // 光球主体 - 带轻微脉冲
  let pulse = sin(frameCount * 0.08) * 3 + magicOrb.size;
  fill(255, 250, 200, 180);
  noStroke();
  ellipse(magicOrb.x, magicOrb.y, pulse, pulse);
  
  // 内层核心
  fill(255, 255, 220, 200);
  ellipse(magicOrb.x, magicOrb.y, magicOrb.size * 0.5, magicOrb.size * 0.5);
  
  drawingContext.shadowBlur = 0;
  
  // 中心亮点
  fill(255, 255, 240, 150);
  ellipse(magicOrb.x, magicOrb.y, 8, 8);
}

// --------- 检测光球与泡泡碰撞 ---------
function checkOrbBubbleCollision() {
  for(let i = bubbles.length - 1; i >= 0; i--){
    let b = bubbles[i];
    
    if(b.popped) continue;
    
    let d = dist(magicOrb.x, magicOrb.y, b.x, b.y);
    
    // 如果光球碰到泡泡，就爆掉泡泡
    if(d < detectionRadius) {
      popBubble(i);
    }
  }
}

// --------- 爆泡泡函数 ---------
function popBubble(bubbleIndex) {
  let b = bubbles[bubbleIndex];
  b.popped = true;
  
  popSound.play();
  for(let j = 0; j < 20; j++) {
    particles.push(new Particle(b.x, b.y, b.col));
  }
  
  setTimeout(() => {
    b.popped = false;
    b.x = random(width);
    b.y = height + b.r;
  }, 500);
  
  score++;
  shakeDuration = 8;
}

// --------- 鼠标控制 ---------
function drawMouse(){
  // 鼠标模式下使用鼠标位置
  magicOrb.x = mouseX;
  magicOrb.y = mouseY;
  
  orbTrail.push(createVector(mouseX, mouseY));
  if(orbTrail.length > trailLength) {
    orbTrail.shift();
  }
  
  // 鼠标模式下持续显示光球
  drawOrbTrail();
  drawOrb();
  checkOrbBubbleCollision();
}

// --------- 点击开始或重新开始 ---------
function mousePressed(){
  if(gameState === "start" || gameState === "end"){
    gameState = "playing";
    timer = 30;
    score = 0;
    bubbles = [];
    orbTrail = [];
    for(let i = 0; i < 10; i++) bubbles.push(new Bubble());
  }
  return false;
}

// 防止右键菜单
function preventRightClick(event) {
  event.preventDefault();
}
document.addEventListener('contextmenu', preventRightClick);