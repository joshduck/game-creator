#!/usr/bin/env bash
# Run once using the AWS connector for the public joshduck.com zone.
set -euo pipefail
export AWS_REGION=us-east-1 AWS_DEFAULT_REGION=us-east-1 AWS_PAGER=""
stack=gamecreator-production
account=$(aws sts get-caller-identity --query Account --output text)
[[ $account =~ ^[0-9]{12}$ ]]
zone=$(aws route53 list-hosted-zones-by-name --dns-name joshduck.com --output json |
  jq -er '[.HostedZones[] | select(.Name=="joshduck.com." and .Config.PrivateZone==false)] |
    if length==1 then .[0].Id | split("/")[-1] else error("Expected one public joshduck.com zone") end')
aws route53 get-hosted-zone --id "$zone" --output json |
  jq -e '(.DelegationSet.NameServers|sort) ==
    (["ns-824.awsdns-39.net","ns-1905.awsdns-46.co.uk","ns-6.awsdns-00.com","ns-1152.awsdns-16.org"]|sort)' >/dev/null ||
  { echo "Check the public nameserver delegation before continuing."; exit 1; }
aws route53 list-resource-record-sets --hosted-zone-id "$zone" --output json |
  jq -e 'all(.ResourceRecordSets[]; .Name != "gamecreator.joshduck.com.")' >/dev/null ||
  { echo "The domain already has records. Check the existing stack."; exit 1; }
provider="arn:aws:iam::$account:oidc-provider/token.actions.githubusercontent.com"
providers=$(aws iam list-open-id-connect-providers --output json)
create=yes
if jq -e --arg arn "$provider" 'any(.OpenIDConnectProviderList[]; .Arn==$arn)' <<<"$providers" >/dev/null; then
  aws iam get-open-id-connect-provider --open-id-connect-provider-arn "$provider" --output json |
    jq -e '.ClientIDList | index("sts.amazonaws.com") != null' >/dev/null
  create=no
fi
aws cloudformation create-stack --stack-name "$stack" --template-body "file://$(dirname "$0")/site.yml" \
  --parameters "ParameterKey=Zone,ParameterValue=$zone" "ParameterKey=CreateGitHubProvider,ParameterValue=$create" \
  --capabilities CAPABILITY_NAMED_IAM >/dev/null
aws cloudformation wait stack-create-complete --stack-name "$stack"
echo "Hosting is ready for the first GitHub promotion."
