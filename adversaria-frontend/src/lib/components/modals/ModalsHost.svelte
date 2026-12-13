<script lang="ts">
  import LoginModal from './LoginModal.svelte';
  import RegisterModal from './RegisterModal.svelte';
  import LogoutModal from './LogoutModal.svelte';
  import DeleteGraphModal from './DeleteGraphModal.svelte';
  import { activeModal, closeModal } from '#lib/stores/ui.store.ts';

  interface Props {
    onDeleteGraph?: (graphId: string) => void;
    onAuthSuccessBeforeResult?: () => void;
  }

  let { onDeleteGraph, onAuthSuccessBeforeResult }: Props = $props();
</script>

<LoginModal
  open={$activeModal?.type === 'login'}
  promptBeforeResult={$activeModal?.type === 'login'
    ? $activeModal.promptBeforeResult
    : false}
  onSuccess={$activeModal?.type === 'login' && $activeModal.promptBeforeResult
    ? onAuthSuccessBeforeResult
    : undefined}
/>

<RegisterModal open={$activeModal?.type === 'register'} />

<LogoutModal open={$activeModal?.type === 'logout'} />

<DeleteGraphModal
  open={$activeModal?.type === 'delete-graph'}
  graphTitle={$activeModal?.type === 'delete-graph'
    ? $activeModal.graphTitle
    : ''}
  onConfirm={() => {
    if ($activeModal?.type === 'delete-graph') {
      onDeleteGraph?.($activeModal.graphId);
    }
    closeModal();
  }}
/>