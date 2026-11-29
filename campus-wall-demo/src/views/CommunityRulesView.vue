<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()

const sections = [
  {
    title: '一、总则',
    items: [
      '本平台为吐鲁番本地校园信息交流社区，仅限吐鲁番本地在校学生使用。',
      '用户须遵守《中华人民共和国网络安全法》《个人信息保护法》《网络信息内容生态治理规定》等法律法规。',
      '平台倡导真实、友善、理性的校园交流氛围，反对任何违法违规和违背公序良俗的行为。'
    ]
  },
  {
    title: '二、账号与身份',
    items: [
      '使用真实校内身份注册，不得冒用、盗用他人身份信息。',
      '一人一号，不得买卖、出租、出借账号。',
      '学号等敏感信息仅用于身份核验，不会对外公开。',
      '发现账号异常或被盗，请及时修改密码并联系管理员。'
    ]
  },
  {
    title: '三、内容规范（禁止发布）',
    items: [
      '违反宪法和法律、危害国家安全、破坏民族团结、损害国家荣誉和利益的内容。',
      '色情、暴力、恐怖、赌博、毒品、枪支弹药等违法信息。',
      '谣言、虚假信息、恶意炒作、误导性内容。',
      '侵犯他人隐私：真实姓名、身份证号、家庭住址、宿舍号、联系方式、监控截图等。',
      '人身攻击、辱骂、歧视、网络暴力、人肉搜索。',
      '广告、诈骗、传销、刷单、非法借贷、虚假兼职。',
      '侵犯他人知识产权的内容。',
      '其他违反法律法规、校园管理制度和公序良俗的内容。'
    ]
  },
  {
    title: '四、树洞与匿名',
    items: [
      '匿名不等于免责，发布者仍需对内容承担相应责任。',
      '涉及情绪危机的内容，平台会提供心理支持资源，必要时转人工介入。',
      '禁止利用匿名功能攻击、诽谤、泄露他人隐私或传播违法信息。',
      '平台保留可溯源记录，仅在安全合规核查时依法使用。'
    ]
  },
  {
    title: '五、旧物交易',
    items: [
      '禁止交易违禁品、假冒伪劣商品、来源不明物品。',
      '建议校内当面交易、当面验货，谨防转账诈骗。',
      '平台仅提供信息发布服务，不参与交易，不承担交易纠纷责任。',
      '发生纠纷应理性协商，涉嫌诈骗请及时报警并联系学校保卫部门。'
    ]
  },
  {
    title: '六、隐私与个人信息保护',
    items: [
      '平台依法保护用户个人信息，不向第三方出售或非法提供。',
      '用户不得收集、使用、传播他人个人信息。',
      '发现隐私泄露可举报，平台将及时核实并处理。',
      '用户注销账号后，平台将依法删除或匿名化处理相关信息。'
    ]
  },
  {
    title: '七、举报与处理',
    items: [
      '用户可对违规内容、违规账号进行举报。',
      '平台按“机器审核 + 人工复核”的方式处理举报。',
      '处理措施包括：内容折叠、删除、警告、禁言、限制功能、封禁账号。',
      '涉嫌违法犯罪的，平台将依法保存记录并移交有关部门。'
    ]
  },
  {
    title: '八、未成年人保护',
    items: [
      '未成年人使用本平台应征得监护人同意。',
      '禁止发布危害未成年人身心健康的内容。',
      '发现涉及未成年人的风险信息，平台将优先处置并联系学校。'
    ]
  },
  {
    title: '九、知识产权',
    items: [
      '转载他人内容应注明来源，不得侵犯著作权。',
      '用户发布原创内容，即授权平台在校内范围展示和传播。',
      '权利人认为内容侵权的，可提供证明材料申请删除。'
    ]
  },
  {
    title: '十、附则',
    items: [
      '本规范自发布之日起生效。',
      '平台有权依据法律法规和学校管理要求更新本规范。',
      '本规范未尽事宜，以国家法律法规和学校相关规定为准。'
    ]
  }
]
</script>

<template>
  <div class="rules">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <strong>社区规范</strong>
      <div class="nav-space"></div>
    </header>

    <section class="intro">
      <p class="kicker">COMMUNITY RULES</p>
      <h1>火洲校园墙<br />社区规范</h1>
      <p class="sub">为了营造真实、友善、安全的校园交流环境，请在使用前阅读并遵守以下规范。</p>
      <p class="updated">更新日期：2026 年 11 月</p>
    </section>

    <section class="sections">
      <article v-for="section in sections" :key="section.title" class="sec">
        <h2>{{ section.title }}</h2>
        <ul>
          <li v-for="(item, index) in section.items" :key="index">{{ item }}</li>
        </ul>
      </article>
    </section>

    <section class="contact">
      <strong>违规举报与咨询</strong>
      <p>学校投诉举报电话：0995-8552650</p>
      <p>也可在平台内对违规内容直接举报，管理员会尽快处理。</p>
    </section>

    <p class="foot">本规范为平台自律规则，最终以国家法律法规和学校相关规定为准。</p>
  </div>
</template>

<style scoped>
.rules {
  min-height: 100%;
  padding: 0 16px 28px;
  background: var(--c-bg);
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 2px 10px;
}

.nav strong {
  font-size: 16px;
}

.nav-icon {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid var(--c-line);
  background: var(--c-surface);
  display: flex;
  align-items: center;
  justify-content: center;
}

.nav-icon svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: var(--c-ink);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.nav-space {
  width: 34px;
}

.intro {
  padding: 18px;
  border-radius: 20px;
  background: linear-gradient(135deg, var(--c-primary-deep), var(--c-accent-2));
  color: #eafaf7;
  margin-bottom: 14px;
}

.kicker {
  font-size: 9.5px;
  letter-spacing: 0.22em;
  opacity: 0.7;
  margin-bottom: 8px;
}

.intro h1 {
  font-size: 22px;
  line-height: 1.2;
  letter-spacing: -0.02em;
}

.sub {
  font-size: 11.5px;
  line-height: 1.7;
  opacity: 0.85;
  margin-top: 10px;
}

.updated {
  font-size: 9.5px;
  opacity: 0.6;
  margin-top: 10px;
}

.sections {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sec {
  padding: 15px 16px;
  border-radius: 16px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
}

.sec h2 {
  font-size: 13.5px;
  color: var(--c-primary-deep);
  margin-bottom: 8px;
}

.sec ul {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.sec li {
  position: relative;
  padding-left: 13px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--c-ink-2);
}

.sec li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 8px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--c-primary);
}

.contact {
  margin-top: 12px;
  padding: 15px 16px;
  border-radius: 16px;
  background: var(--c-surface-2);
  border: 1px solid var(--c-line);
}

.contact strong {
  font-size: 12.5px;
  color: var(--c-ink);
}

.contact p {
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--c-ink-2);
  margin-top: 4px;
}

.foot {
  text-align: center;
  font-size: 9.5px;
  line-height: 1.6;
  color: var(--c-ink-3);
  margin-top: 14px;
}
</style>