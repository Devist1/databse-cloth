<template>
  <div class="login-page">
    <div class="login-card">
      <div class="login-brand">
        <h1>衣序</h1>
        <span>Ma Garde-Robe</span>
      </div>

      <div class="login-tabs">
        <button
          type="button"
          class="login-tab"
          :class="{ 'is-active': mode === 'login' }"
          @click="switchMode('login')"
        >登录</button>
        <button
          type="button"
          class="login-tab"
          :class="{ 'is-active': mode === 'register' }"
          @click="switchMode('register')"
        >注册</button>
      </div>

      <form class="login-form" novalidate @submit.prevent="handleSubmit">
        <div class="field">
          <label class="field-label" for="lUsername">用户名</label>
          <input id="lUsername" v-model.trim="form.username" class="input" type="text" placeholder="请输入用户名" />
        </div>

        <div class="field">
          <label class="field-label" for="lPassword">密码</label>
          <input id="lPassword" v-model="form.password" class="input" type="password" placeholder="请输入密码" />
        </div>

        <div v-if="mode === 'register'" class="field">
          <label class="field-label" for="lPassword2">确认密码</label>
          <input id="lPassword2" v-model="form.password2" class="input" type="password" placeholder="请再次输入密码" />
        </div>

        <p v-if="errorMsg" class="form-error">{{ errorMsg }}</p>

        <button type="submit" class="btn btn-primary login-submit" :disabled="submitting">
          {{ submitting ? '请稍候...' : mode === 'login' ? '登 录' : '注 册' }}
        </button>
      </form>

      <p v-if="mode === 'login'" class="login-hint">演示账号：admin / 123456</p>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { authApi } from '../api';
import { setToken, setUser } from '../utils/auth';
import { useMeta } from '../composables/useMeta';

const router = useRouter();
const { invalidateMeta } = useMeta();
const mode = ref('login');
const submitting = ref(false);
const errorMsg = ref('');

const form = reactive({
  username: '',
  password: '',
  password2: ''
});

function switchMode(m) {
  mode.value = m;
  errorMsg.value = '';
}

async function handleSubmit() {
  errorMsg.value = '';
  if (!form.username) {
    errorMsg.value = '请输入用户名';
    return;
  }
  if (!form.password) {
    errorMsg.value = '请输入密码';
    return;
  }
  if (mode.value === 'register') {
    if (form.password.length < 6) {
      errorMsg.value = '密码至少 6 位';
      return;
    }
    if (form.password !== form.password2) {
      errorMsg.value = '两次输入的密码不一致';
      return;
    }
  }

  submitting.value = true;
  try {
    const data = mode.value === 'login'
      ? await authApi.login({ username: form.username, password: form.password })
      : await authApi.register({ username: form.username, password: form.password });

    setToken(data.token);
    setUser(data.user);
    invalidateMeta();
    router.replace('/closet');
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: #f7f3ef;
}

.login-card {
  width: 100%;
  max-width: 380px;
  background: #fff;
  border-radius: 16px;
  padding: 40px 36px;
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.08);
}

.login-brand {
  text-align: center;
  margin-bottom: 24px;
}

.login-brand h1 {
  font-size: 34px;
  letter-spacing: 0.2em;
  margin: 0 0 4px;
  color: #2b2320;
}

.login-brand span {
  font-family: 'Cormorant Garamond', serif;
  font-style: italic;
  color: #a08c80;
  letter-spacing: 0.08em;
}

.login-tabs {
  display: flex;
  border-bottom: 1px solid #eee;
  margin-bottom: 24px;
}

.login-tab {
  flex: 1;
  background: none;
  border: none;
  padding: 10px;
  font-size: 15px;
  color: #a08c80;
  cursor: pointer;
  border-bottom: 2px solid transparent;
}

.login-tab.is-active {
  color: #2b2320;
  border-bottom-color: #2b2320;
  font-weight: 600;
}

.login-form .field {
  margin-bottom: 18px;
}

.login-submit {
  width: 100%;
  margin-top: 6px;
}

.login-hint {
  margin-top: 18px;
  text-align: center;
  color: #a08c80;
  font-size: 13px;
}
</style>
