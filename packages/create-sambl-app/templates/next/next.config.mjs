import { withSamblUi } from '@sambl/ui-config/next';

export default withSamblUi(process.env.SAMBL_DOCKER_BUILD === '1' ? { output: 'standalone' } : {});
